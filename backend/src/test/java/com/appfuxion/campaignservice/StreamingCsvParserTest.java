package com.appfuxion.campaignservice;

import com.appfuxion.campaignservice.campaign.application.StreamingCsvParser;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class StreamingCsvParserTest {

    private final StreamingCsvParser parser = new StreamingCsvParser();

    @Test
    void streamsLargeCsvInBoundedBatches() throws Exception {
        StringBuilder sb = new StringBuilder("\uFEFFrecipientId,email,phone,timezone\n");
        for (int i = 1; i <= 1250; i++) {
            sb.append("cust-").append(i)
              .append(",user").append(i).append("@example.com,+6012345").append(String.format("%04d", i))
              .append(",Asia/Kuala_Lumpur\n");
        }
        AtomicInteger batchCount = new AtomicInteger();
        int total = parser.parseInBatches(
                new ByteArrayInputStream(sb.toString().getBytes(StandardCharsets.UTF_8)),
                Channel.EMAIL,
                500,
                batch -> {
                    assertTrue(batch.size() <= 500);
                    batchCount.incrementAndGet();
                }
        );
        assertEquals(1250, total);
        assertEquals(3, batchCount.get());
    }

    @Test
    void rejectsInvalidHeader() {
        String csv = "id,mail,mobile\n1,a@b.com,+6012345678\n";
        assertThrows(IllegalArgumentException.class, () ->
                parser.parseInBatches(
                        new ByteArrayInputStream(csv.getBytes(StandardCharsets.UTF_8)),
                        Channel.EMAIL,
                        100,
                        batch -> {}
                ));
    }
}
