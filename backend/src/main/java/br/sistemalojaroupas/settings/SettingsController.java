package br.sistemalojaroupas.settings;

import br.sistemalojaroupas.auth.AccessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
class SettingsController {

    private final StoreSettingsRepository repository;
    private final AccessService access;

    record SettingsForm(
            @NotBlank(message = "Informe o nome da loja") @Size(max = 60) String storeName,
            @NotNull(message = "Informe a meta") @Positive(message = "A meta precisa ser maior que zero")
            @Digits(integer = 9, fraction = 2, message = "Meta inválida") BigDecimal monthlyGoal) {
    }

    record SettingsView(String storeName, BigDecimal monthlyGoal) {}

    /** Todos leem o nome da loja, usado no menu e no recibo. A meta só vai para quem vê o painel. */
    @GetMapping
    SettingsView get() {
        StoreSettings settings = repository.current();
        return new SettingsView(settings.getStoreName(),
                access.can("DASHBOARD") ? settings.getMonthlyGoal() : null);
    }

    @PutMapping
    @PreAuthorize("@access.can('DASHBOARD')")
    StoreSettings update(@Valid @RequestBody SettingsForm form) {
        StoreSettings settings = repository.current();
        settings.setStoreName(form.storeName().trim());
        settings.setMonthlyGoal(form.monthlyGoal());
        return repository.save(settings);
    }
}
