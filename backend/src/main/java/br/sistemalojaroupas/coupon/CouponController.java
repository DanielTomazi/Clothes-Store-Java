package br.sistemalojaroupas.coupon;

import static br.sistemalojaroupas.common.BusinessException.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@Transactional
@RequestMapping("/api/coupons")
@RequiredArgsConstructor
public class CouponController {

    private final CouponRepository coupons;

    public record CouponForm(
            @NotNull @Pattern(regexp = "[A-Za-z0-9]{3,20}", message = "Use de 3 a 20 letras ou números") String code,
            @NotNull(message = "Escolha o tipo") Coupon.Type type,
            @NotNull(message = "Informe o valor") @Positive(message = "Valor inválido")
            @Digits(integer = 8, fraction = 2, message = "Valor inválido") BigDecimal value,
            @PositiveOrZero(message = "Valor inválido")
            @Digits(integer = 8, fraction = 2, message = "Valor inválido") BigDecimal minTotal,
            LocalDate validUntil,
            @Positive(message = "Limite inválido") Integer maxUses,
            boolean active) {
    }

    public record Discount(String code, BigDecimal discount) {
    }

    @GetMapping
    @Transactional(readOnly = true)
    @PreAuthorize("@access.can('PRODUCT')")
    public List<Coupon> list() {
        return coupons.findAll(Sort.by("id").descending());
    }

    @GetMapping("/check")
    @Transactional(readOnly = true)
    @PreAuthorize("@access.can('SALE')")
    public Discount check(@RequestParam String code, @RequestParam BigDecimal subtotal) {
        Coupon coupon = coupons.findByCode(code.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> notFound("Cupom não encontrado."));
        return new Discount(coupon.getCode(), coupon.discountFor(subtotal));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@access.can('PRODUCT')")
    public Coupon create(@Valid @RequestBody CouponForm form) {
        return coupons.save(fill(new Coupon(), form, -1L));
    }

    @PutMapping("/{id}")
    @PreAuthorize("@access.can('PRODUCT')")
    public Coupon update(@PathVariable Long id, @Valid @RequestBody CouponForm form) {
        return fill(coupons.findById(id).orElseThrow(() -> notFound("Cupom não encontrado.")), form, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@access.can('PRODUCT')")
    public void delete(@PathVariable Long id) {
        coupons.deleteById(id);
    }

    private Coupon fill(Coupon coupon, CouponForm form, Long id) {
        String code = form.code().toUpperCase(Locale.ROOT);
        if (coupons.existsByCodeAndIdNot(code, id)) throw conflict("Já existe um cupom com este código.");
        if (form.type() == Coupon.Type.PERCENT && form.value().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw invalid("O desconto não pode passar de 100%.");
        }
        coupon.setCode(code);
        coupon.setType(form.type());
        coupon.setValue(form.value());
        coupon.setMinTotal(form.minTotal() == null ? BigDecimal.ZERO : form.minTotal());
        coupon.setValidUntil(form.validUntil());
        coupon.setMaxUses(form.maxUses());
        coupon.setActive(form.active());
        return coupon;
    }
}
