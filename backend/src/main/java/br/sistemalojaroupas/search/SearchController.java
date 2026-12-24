package br.sistemalojaroupas.search;

import br.sistemalojaroupas.auth.AccessService;
import br.sistemalojaroupas.common.PageResponse;
import br.sistemalojaroupas.common.Text;
import br.sistemalojaroupas.customer.Customer;
import br.sistemalojaroupas.customer.CustomerRepository;
import br.sistemalojaroupas.product.ProductService;
import br.sistemalojaroupas.product.ProductView;
import br.sistemalojaroupas.sale.SaleService;
import br.sistemalojaroupas.sale.SaleView;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Busca única da paleta de comandos. Cada grupo respeita a permissão do usuário. */
@RestController
@RequiredArgsConstructor
class SearchController {

    private static final int LIMIT = 5;

    private final AccessService access;
    private final ProductService products;
    private final CustomerRepository customers;
    private final SaleService sales;

    record CustomerHit(Long id, String name, String cpf) {}

    record Results(List<ProductView> products, List<CustomerHit> customers, List<SaleView> sales) {}

    @GetMapping("/api/search")
    Results search(@RequestParam String q) {
        if (q.trim().length() < 2 && !q.trim().matches("\\d")) return new Results(List.of(), List.of(), List.of());
        String digits = q.chars().anyMatch(Character::isLetter) ? "" : Text.digits(q);
        return new Results(
                products.search(new ProductService.Filter(q, null, null, null, null, null), "name", 0, LIMIT).items(),
                !access.can("CUSTOMER") ? List.of()
                        : customers.search(Text.contains(q), digits, PageResponse.request(0, LIMIT, Sort.by("searchText")))
                                .map(SearchController::hit).getContent(),
                !access.can("SALE") ? List.of()
                        : sales.search(new SaleService.Filter(q, null, null, null, null), 0, LIMIT).items());
    }

    private static CustomerHit hit(Customer c) {
        return new CustomerHit(c.getId(), c.getName(), c.getCpf());
    }
}
