package br.sistemalojaroupas.auth;

import br.sistemalojaroupas.common.BusinessException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Pausa as tentativas de login depois de cinco erros seguidos no mesmo usuário e IP. */
@Component
class LoginThrottle {

    private static final int MAX_FAILURES = 5;
    private static final Duration PAUSE = Duration.ofMinutes(1);

    private record Attempts(int failures, Instant last) {}

    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();

    void check(String key) {
        Attempts a = attempts.get(key);
        if (a != null && a.failures >= MAX_FAILURES && a.last.plus(PAUSE).isAfter(Instant.now())) {
            throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS,
                    "Muitas tentativas seguidas. Aguarde um minuto e tente de novo.");
        }
    }

    void failed(String key) {
        attempts.merge(key, new Attempts(1, Instant.now()), (old, one) ->
                new Attempts(old.last.plus(PAUSE).isBefore(one.last) ? 1 : old.failures + 1, one.last));
    }

    void succeeded(String key) {
        attempts.remove(key);
    }

    @Scheduled(fixedDelay = 600_000)
    void cleanUp() {
        attempts.values().removeIf(a -> a.last.plus(PAUSE).isBefore(Instant.now()));
    }
}
