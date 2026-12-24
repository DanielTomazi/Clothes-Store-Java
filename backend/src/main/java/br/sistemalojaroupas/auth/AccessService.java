package br.sistemalojaroupas.auth;

import br.sistemalojaroupas.common.BusinessException;
import br.sistemalojaroupas.employee.Permission;
import java.util.Collection;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Permissões do usuário logado. São consultadas no banco a cada requisição, então mudar um cargo ou
 * remover um funcionário vale na hora, sem esperar novo login.
 */
@Service("access")
@RequiredArgsConstructor
public class AccessService {

    private final UserAccountRepository users;

    public UserAccount current() {
        return find().orElseThrow(
                () -> new BusinessException(HttpStatus.UNAUTHORIZED, "Sua sessão terminou. Entre novamente."));
    }

    /** Usado nas expressões {@code @PreAuthorize}. Basta uma das permissões. */
    public boolean can(String... anyOf) {
        UserAccount user = current();
        if (user.isMustChangePassword()) return false;
        for (String permission : anyOf) {
            if (user.permissions().contains(Permission.valueOf(permission))) return true;
        }
        return false;
    }

    /** Impede que alguém conceda, edite ou redefina acesso maior do que o próprio. */
    public void requireCovers(Collection<Permission> permissions) {
        if (!current().permissions().containsAll(permissions)) {
            throw BusinessException.forbidden("Este cargo tem permissões que o seu não tem.");
        }
    }

    private Optional<UserAccount> find() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Long id)) return Optional.empty();
        return users.findById(id);
    }
}
