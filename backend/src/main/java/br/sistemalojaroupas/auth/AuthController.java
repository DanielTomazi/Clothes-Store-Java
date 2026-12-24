package br.sistemalojaroupas.auth;

import br.sistemalojaroupas.common.BusinessException;
import br.sistemalojaroupas.employee.Permission;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final UserAccountRepository users;
    private final PasswordEncoder encoder;
    private final SecurityContextRepository contexts;
    private final AccessService access;
    private final LoginThrottle throttle;
    private final String dummyHash;

    AuthController(UserAccountRepository users, PasswordEncoder encoder, SecurityContextRepository contexts,
                   AccessService access, LoginThrottle throttle) {
        this.users = users;
        this.encoder = encoder;
        this.contexts = contexts;
        this.access = access;
        this.throttle = throttle;
        this.dummyHash = encoder.encode("usuario-inexistente");
    }

    record LoginForm(
            @NotBlank(message = "Informe o usuário") String username,
            @NotBlank(message = "Informe a senha") String password) {
    }

    record PasswordForm(
            @NotBlank(message = "Informe a senha atual") String currentPassword,
            @NotBlank @Size(min = 8, max = 72, message = "Use de 8 a 72 caracteres") String newPassword) {
    }

    record Me(Long id, String name, String username, String office, Set<Permission> permissions,
              boolean mustChangePassword) {
        static Me of(UserAccount u) {
            return new Me(u.getId(), u.displayName(), u.getUsername(),
                    u.getEmployee() == null ? "Acesso total" : u.getEmployee().getOffice().getName(),
                    u.permissions(), u.isMustChangePassword());
        }
    }

    @PostMapping("/login")
    Me login(@Valid @RequestBody LoginForm form, HttpServletRequest request, HttpServletResponse response) {
        String key = form.username().trim().toLowerCase(Locale.ROOT) + "|" + request.getRemoteAddr();
        throttle.check(key);

        UserAccount user = users.findByUsernameIgnoreCase(form.username().trim()).orElse(null);
        // Compara mesmo sem usuário, para o tempo de resposta não revelar quais logins existem.
        boolean matches = encoder.matches(form.password(), user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !matches) {
            throttle.failed(key);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "Usuário ou senha inválidos.");
        }
        throttle.succeeded(key);

        request.getSession(true);
        request.changeSessionId();
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(user.getId(), null, List.of()));
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return Me.of(user);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
        SecurityContextHolder.clearContext();
    }

    @GetMapping("/me")
    Me me() {
        return Me.of(access.current());
    }

    @PostMapping("/password")
    @Transactional
    public Me changePassword(@Valid @RequestBody PasswordForm form) {
        UserAccount user = access.current();
        if (!encoder.matches(form.currentPassword(), user.getPasswordHash())) {
            throw BusinessException.invalid("A senha atual está incorreta.");
        }
        if (form.newPassword().equals(form.currentPassword())) {
            throw BusinessException.invalid("A nova senha precisa ser diferente da atual.");
        }
        user.setPasswordHash(encoder.encode(form.newPassword()));
        user.setMustChangePassword(false);
        return Me.of(user);
    }
}
