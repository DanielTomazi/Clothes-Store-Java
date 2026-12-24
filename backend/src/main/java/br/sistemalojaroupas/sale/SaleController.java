package br.sistemalojaroupas.sale;

import br.sistemalojaroupas.common.Csv;
import br.sistemalojaroupas.common.PageResponse;
import br.sistemalojaroupas.sale.SaleService.Filter;
import br.sistemalojaroupas.sale.SaleService.SaleForm;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.format.DateTimeFormatter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
@PreAuthorize("@access.can('SALE')")
class SaleController {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final SaleService service;

    record CancelForm(@NotBlank(message = "Informe o motivo") @Size(max = 200) String reason) {
    }

    @GetMapping
    PageResponse<SaleView> search(Filter filter, @RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "20") int pageSize) {
        return service.search(filter, page, pageSize);
    }

    @GetMapping("/{id}")
    SaleView get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SaleView create(@Valid @RequestBody SaleForm form) {
        return service.create(form);
    }

    @PostMapping("/{id}/cancel")
    SaleView cancel(@PathVariable Long id, @Valid @RequestBody CancelForm form) {
        return service.cancel(id, form.reason());
    }

    @GetMapping("/export")
    ResponseEntity<byte[]> export(Filter filter) {
        Csv csv = new Csv().row("Venda", "Data", "Situação", "Cliente", "Vendedor", "Pagamento", "Parcelas",
                "Subtotal", "Desconto", "Cupom", "Total");
        service.export(filter).forEach(s -> csv.row(s.id(), DATE.format(s.moment()),
                s.status() == Sale.Status.COMPLETED ? "Concluída" : "Cancelada", s.customerName(), s.sellerName(),
                s.payment().getLabel(), s.installments(), s.subtotal(), s.discount(), s.couponCode(), s.total()));
        return csv.download("vendas.csv");
    }
}
