package br.sistemalojaroupas.customer;

import static br.sistemalojaroupas.common.BusinessException.conflict;
import static br.sistemalojaroupas.common.BusinessException.notFound;

import br.sistemalojaroupas.activity.Activity.Kind;
import br.sistemalojaroupas.activity.ActivityService;
import br.sistemalojaroupas.common.Cpf;
import br.sistemalojaroupas.common.PageResponse;
import br.sistemalojaroupas.common.Text;
import br.sistemalojaroupas.sale.SaleRepository;
import br.sistemalojaroupas.sale.SaleRepository.CustomerTotals;
import br.sistemalojaroupas.sale.SaleView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@Transactional
@RequestMapping("/api/customers")
@RequiredArgsConstructor
public class CustomerController {

    private static final long NEW = -1L;

    private final CustomerRepository customers;
    private final SaleRepository sales;
    private final ActivityService activities;

    public record CustomerForm(
            @NotBlank(message = "Informe o nome") @Size(max = 120) String name,
            @NotBlank(message = "Informe o CPF") @Cpf String cpf,
            @Email(message = "E-mail inválido") @Size(max = 120) String email,
            @Pattern(regexp = "|\\D*(\\d\\D*){10,11}", message = "Telefone inválido") String phone) {
    }

    public record CustomerView(Long id, String name, String cpf, String email, String phone, LocalDateTime createdAt,
                               long purchases, BigDecimal totalSpent, LocalDateTime lastPurchase, LoyaltyTier tier) {

        static CustomerView of(Customer c, CustomerTotals t) {
            BigDecimal spent = t == null ? BigDecimal.ZERO : t.total();
            return new CustomerView(c.getId(), c.getName(), c.getCpf(), c.getEmail(), c.getPhone(), c.getCreatedAt(),
                    t == null ? 0 : t.purchases(), spent, t == null ? null : t.lastPurchase(), LoyaltyTier.of(spent));
        }
    }

    public record CustomerDetails(CustomerView customer, BigDecimal nextTierAt, List<SaleView> lastSales) {
    }

    /** Quem vende também precisa localizar o cliente no caixa. */
    @GetMapping
    @Transactional(readOnly = true)
    @PreAuthorize("@access.can('CUSTOMER', 'SALE')")
    public PageResponse<CustomerView> search(@RequestParam(defaultValue = "") String q,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int pageSize) {
        // Só trata como CPF o que foi digitado sem letras.
        String digits = q.chars().anyMatch(Character::isLetter) ? "" : Text.digits(q);
        Page<Customer> found = customers.search(Text.contains(q), digits,
                PageResponse.request(page, pageSize, Sort.by("searchText", "id")));
        Map<Long, CustomerTotals> totals = sales
                .totalsByCustomer(found.map(Customer::getId).getContent()).stream()
                .collect(Collectors.toMap(CustomerTotals::customerId, Function.identity()));
        return PageResponse.of(found, c -> CustomerView.of(c, totals.get(c.getId())));
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    @PreAuthorize("@access.can('CUSTOMER')")
    public CustomerDetails get(@PathVariable Long id) {
        CustomerView view = view(find(id));
        return new CustomerDetails(view, view.tier().nextAt(),
                sales.findTop10ByCustomerIdOrderByMomentDesc(id).stream().map(SaleView::of).toList());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("@access.can('CUSTOMER')")
    public CustomerView create(@Valid @RequestBody CustomerForm form) {
        Customer customer = customers.save(fill(new Customer(), form, NEW));
        activities.record(Kind.CUSTOMER_CREATED, customer.getName() + " agora é cliente", customer.getId());
        return view(customer);
    }

    @PutMapping("/{id}")
    @PreAuthorize("@access.can('CUSTOMER')")
    public CustomerView update(@PathVariable Long id, @Valid @RequestBody CustomerForm form) {
        return view(fill(find(id), form, id));
    }

    /** As vendas continuam no histórico, com o nome gravado nelas, mas sem o vínculo. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@access.can('CUSTOMER')")
    public void delete(@PathVariable Long id) {
        Customer customer = find(id);
        sales.unlinkCustomer(id);
        customers.delete(customer);
    }

    private CustomerView view(Customer c) {
        return CustomerView.of(c, sales.totalsByCustomer(List.of(c.getId())).stream().findFirst().orElse(null));
    }

    private Customer fill(Customer customer, CustomerForm form, Long id) {
        String cpf = Text.digits(form.cpf());
        if (customers.existsByCpfAndIdNot(cpf, id)) throw conflict("Já existe um cliente com este CPF.");
        customer.setName(form.name().trim());
        customer.setCpf(cpf);
        customer.setEmail(Text.hasText(form.email()) ? form.email().trim() : null);
        customer.setPhone(Text.hasText(form.phone()) ? Text.digits(form.phone()) : null);
        return customer;
    }

    private Customer find(Long id) {
        return customers.findById(id).orElseThrow(() -> notFound("Cliente não encontrado."));
    }
}
