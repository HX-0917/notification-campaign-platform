package com.appfuxion.campaignservice.campaign.application;

import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.domain.ValueObjects.EmailAddress;
import com.appfuxion.campaignservice.shared.domain.ValueObjects.PhoneNumber;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;

@Component
public class StreamingCsvParser {

    public record CsvRecipientRow(
            String recipientId,
            String email,
            String phone,
            String timezone
    ) {}

    public int parseInBatches(
            InputStream inputStream,
            Channel channel,
            int batchSize,
            Consumer<List<CsvRecipientRow>> batchConsumer) throws IOException {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8), 64 * 1024)) {
            String headerLine = reader.readLine();
            if (headerLine == null) {
                throw new IllegalArgumentException("CSV file is empty");
            }
            headerLine = stripBom(headerLine).trim();
            String[] headers = splitCsvLine(headerLine);
            if (headers.length < 3
                    || !"recipientId".equalsIgnoreCase(headers[0].trim())
                    || !"email".equalsIgnoreCase(headers[1].trim())
                    || !"phone".equalsIgnoreCase(headers[2].trim())) {
                throw new IllegalArgumentException("Invalid CSV header. Expected: recipientId,email,phone[,timezone]");
            }

            List<CsvRecipientRow> batch = new ArrayList<>(batchSize);
            String line;
            int lineNumber = 1;
            int totalRows = 0;

            while ((line = reader.readLine()) != null) {
                lineNumber++;
                if (line.isBlank()) {
                    continue;
                }
                String[] cols = splitCsvLine(line);
                if (cols.length < 3) {
                    throw new IllegalArgumentException("Malformed CSV row at line " + lineNumber + ": expected at least 3 columns");
                }
                String recipientId = cols[0].trim();
                String email = cols[1].trim();
                String phone = cols[2].trim();
                String timezone = cols.length >= 4 && !cols[3].isBlank() ? cols[3].trim() : "Asia/Kuala_Lumpur";

                if (recipientId.isBlank()) {
                    throw new IllegalArgumentException("Missing recipientId at line " + lineNumber);
                }
                if (channel == Channel.EMAIL) {
                    email = new EmailAddress(email).value();
                } else if (!email.isBlank()) {
                    email = new EmailAddress(email).value();
                }
                if (channel == Channel.SMS) {
                    phone = new PhoneNumber(phone).value();
                } else if (!phone.isBlank()) {
                    phone = new PhoneNumber(phone).value();
                }

                batch.add(new CsvRecipientRow(recipientId, email, phone, timezone));
                totalRows++;

                if (batch.size() >= batchSize) {
                    batchConsumer.accept(batch);
                    batch.clear();
                }
            }

            if (!batch.isEmpty()) {
                batchConsumer.accept(batch);
            }
            if (totalRows == 0) {
                throw new IllegalArgumentException("CSV file contains no recipient rows");
            }
            return totalRows;
        }
    }

    private String stripBom(String value) {
        if (value.startsWith("\uFEFF")) {
            return value.substring(1);
        }
        return value;
    }

    private String[] splitCsvLine(String line) {
        List<String> parts = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                inQuotes = !inQuotes;
            } else if (c == ',' && !inQuotes) {
                parts.add(current.toString());
                current.setLength(0);
            } else {
                current.append(c);
            }
        }
        parts.add(current.toString());
        return parts.toArray(new String[0]);
    }
}
