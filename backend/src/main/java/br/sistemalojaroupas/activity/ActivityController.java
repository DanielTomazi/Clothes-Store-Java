package br.sistemalojaroupas.activity;

import br.sistemalojaroupas.auth.AccessService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/activities")
@RequiredArgsConstructor
class ActivityController {

    private final ActivityService service;
    private final AccessService access;

    @GetMapping
    List<Activity> recent() {
        return service.recent(access.current().permissions());
    }

    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    SseEmitter stream() {
        return service.connect(access.current().permissions());
    }
}
