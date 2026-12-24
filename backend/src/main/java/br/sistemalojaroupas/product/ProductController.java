package br.sistemalojaroupas.product;

import br.sistemalojaroupas.common.Csv;
import br.sistemalojaroupas.common.PageResponse;
import br.sistemalojaroupas.product.ProductService.*;
import jakarta.validation.Valid;
import java.time.LocalDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
class ProductController {

    private final ProductService service;

    record MovementView(Long id, StockMovement.Type type, int delta, int balance, String reason, String userName,
                        LocalDateTime moment) {
    }

    @GetMapping
    PageResponse<ProductView> search(Filter filter,
                                     @RequestParam(defaultValue = "name") String sort,
                                     @RequestParam(defaultValue = "0") int page,
                                     @RequestParam(name = "pageSize", defaultValue = "24") int pageSize) {
        return service.search(filter, sort, page, pageSize);
    }

    @GetMapping("/export")
    @PreAuthorize("@access.can('PRODUCT')")
    ResponseEntity<byte[]> export(Filter filter) {
        Csv csv = new Csv().row("Código", "Descrição", "Categoria", "Marca", "Cor", "Tamanho", "Custo", "Preço",
                "Quantidade", "Mínimo");
        service.export(filter).forEach(p -> csv.row(p.getId(), p.getDescription(), p.getCategory().getName(),
                p.getBrand().getName(), p.getColor().getName(), p.getSize(), p.getCostPrice(), p.getSalePrice(),
                p.getQuantity(), p.getMinQuantity()));
        return csv.download("produtos.csv");
    }

    @GetMapping("/{id}")
    ProductView get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@access.can('PRODUCT')")
    ProductView create(@Valid @RequestBody ProductForm form) {
        return service.create(form);
    }

    @PutMapping("/{id}")
    @PreAuthorize("@access.can('PRODUCT')")
    ProductView update(@PathVariable Long id, @Valid @RequestBody ProductForm form) {
        return service.update(id, form);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@access.can('PRODUCT')")
    void delete(@PathVariable Long id) {
        service.delete(id);
    }

    @PostMapping("/{id}/stock")
    @PreAuthorize("@access.can('PRODUCT')")
    ProductView moveStock(@PathVariable Long id, @Valid @RequestBody StockForm form) {
        return service.moveStock(id, form);
    }

    @GetMapping("/{id}/movements")
    @PreAuthorize("@access.can('PRODUCT')")
    List<MovementView> movements(@PathVariable Long id) {
        return service.movements(id).stream().map(m -> new MovementView(m.getId(), m.getType(), m.getDelta(),
                m.getBalance(), m.getReason(), m.getUserName(), m.getMoment())).toList();
    }
}
