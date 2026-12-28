package com.appfuxion.campaignservice.delivery.application;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class PartitionedWorkerPool {

    private static final Logger log = LoggerFactory.getLogger(PartitionedWorkerPool.class);

    private final int partitions;
    private final int capacityPerPartition;
    private final List<BlockingQueue<String>> partitionQueues;
    private final NotificationDeliveryProcessor processor;
    private final ExecutorService executorService;
    private volatile boolean running = true;

    public PartitionedWorkerPool(
            NotificationDeliveryProcessor processor,
            @Value("${app.worker.partitions:4}") int partitions,
            @Value("${app.worker.queue-capacity-per-partition:5000}") int capacityPerPartition) {
        this.processor = processor;
        this.partitions = Math.max(1, partitions);
        this.capacityPerPartition = Math.max(100, capacityPerPartition);
        this.partitionQueues = new ArrayList<>(this.partitions);
        for (int i = 0; i < this.partitions; i++) {
            this.partitionQueues.add(new ArrayBlockingQueue<>(this.capacityPerPartition));
        }
        AtomicInteger threadIndex = new AtomicInteger(0);
        this.executorService = Executors.newFixedThreadPool(this.partitions, runnable -> {
            Thread thread = new Thread(runnable, "notification-partition-" + threadIndex.getAndIncrement());
            thread.setDaemon(true);
            return thread;
        });
    }

    @PostConstruct
    public void startWorkers() {
        for (int partition = 0; partition < partitions; partition++) {
            final int partitionId = partition;
            executorService.submit(() -> runPartitionLoop(partitionId));
        }
        log.info("Started {} partitioned notification worker threads (queueCapacityPerPartition={})",
                partitions, capacityPerPartition);
    }

    private void runPartitionLoop(int partitionId) {
        BlockingQueue<String> queue = partitionQueues.get(partitionId);
        while (running || !queue.isEmpty()) {
            try {
                String jobId = queue.poll(250, TimeUnit.MILLISECONDS);
                if (jobId != null) {
                    processor.processJob(jobId);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception ex) {
                log.error("Partition {} worker caught unexpected error", partitionId, ex);
            }
        }
    }

    /**
     * Enqueues with bounded queue back-pressure: returns false when saturated so caller
     * leaves the job in DB as PENDING for scheduler pickup rather than exhausting heap.
     */
    public boolean trySubmit(int partitionKey, String jobId) {
        int index = Math.floorMod(partitionKey, partitions);
        return partitionQueues.get(index).offer(jobId);
    }

    public int totalQueueBacklog() {
        int sum = 0;
        for (BlockingQueue<String> queue : partitionQueues) {
            sum += queue.size();
        }
        return sum;
    }

    public int getPartitions() {
        return partitions;
    }

    public int getTotalCapacity() {
        return partitions * capacityPerPartition;
    }

    @PreDestroy
    public void shutdown() {
        running = false;
        executorService.shutdown();
    }
}
