package com.appfuxion.campaignservice.provider.api;

import com.appfuxion.campaignservice.provider.application.SimulatedProviderService;
import com.appfuxion.campaignservice.provider.application.SimulatedProviderService.ProviderSendRequest;
import com.appfuxion.campaignservice.provider.application.SimulatedProviderService.ProviderSendResponse;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/provider")
public class SimulatedProviderController {

    private final SimulatedProviderService providerService;

    public SimulatedProviderController(SimulatedProviderService providerService) {
        this.providerService = providerService;
    }

    @PostMapping("/email/send")
    public ResponseEntity<ProviderSendResponse> sendEmail(@RequestBody ProviderSendRequest request) {
        ProviderSendResponse response = providerService.send(Channel.EMAIL, request);
        return ResponseEntity.status(response.statusCode()).body(response);
    }

    @PostMapping("/sms/send")
    public ResponseEntity<ProviderSendResponse> sendSms(@RequestBody ProviderSendRequest request) {
        ProviderSendResponse response = providerService.send(Channel.SMS, request);
        return ResponseEntity.status(response.statusCode()).body(response);
    }

    @PostMapping("/push/send")
    public ResponseEntity<ProviderSendResponse> sendPush(@RequestBody ProviderSendRequest request) {
        ProviderSendResponse response = providerService.send(Channel.PUSH, request);
        return ResponseEntity.status(response.statusCode()).body(response);
    }
}
