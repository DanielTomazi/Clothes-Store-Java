package br.sistemalojaroupas.activity;

import br.sistemalojaroupas.activity.Activity.Kind;
import br.sistemalojaroupas.employee.Permission;
import java.io.IOException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Registra acontecimentos e os envia por Server-Sent Events a quem tem permissão para vê-los. */
@Service
@RequiredArgsConstructor
public class ActivityService {

    /** Conexões curtas: o navegador reconecta sozinho e as permissões são lidas de novo. */
    private static final Duration CONNECTION = Duration.ofMinutes(10);

    private final ActivityRepository repository;
    private final ApplicationEventPublisher events;
    private final Map<SseEmitter, Set<Permission>> listeners = new ConcurrentHashMap<>();

    @Transactional
    public void record(Kind kind, String message, Long targetId) {
        events.publishEvent(repository.save(new Activity(kind, message, targetId, LocalDateTime.now())));
    }

    @Transactional(readOnly = true)
    public List<Activity> recent(Set<Permission> permissions) {
        List<Kind> kinds = Arrays.stream(Kind.values()).filter(k -> permissions.contains(k.getAudience())).toList();
        return repository.findTop30ByKindInOrderByIdDesc(kinds);
    }

    public SseEmitter connect(Set<Permission> permissions) {
        SseEmitter emitter = new SseEmitter(CONNECTION.toMillis());
        emitter.onCompletion(() -> listeners.remove(emitter));
        emitter.onTimeout(emitter::complete);
        emitter.onError(e -> listeners.remove(emitter));
        listeners.put(emitter, Set.copyOf(permissions));
        send(emitter, SseEmitter.event().comment("conectado"));
        return emitter;
    }

    /** Só depois do commit, para nunca avisar sobre uma venda que foi desfeita. */
    @TransactionalEventListener
    void broadcast(Activity activity) {
        listeners.forEach((emitter, permissions) -> {
            if (permissions.contains(activity.getKind().getAudience())) {
                send(emitter, SseEmitter.event().name("activity").data(activity));
            }
        });
    }

    @Scheduled(fixedRate = 25_000)
    void keepAlive() {
        listeners.keySet().forEach(emitter -> send(emitter, SseEmitter.event().comment("ping")));
    }

    private void send(SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | IllegalStateException e) {
            listeners.remove(emitter);
        }
    }
}
