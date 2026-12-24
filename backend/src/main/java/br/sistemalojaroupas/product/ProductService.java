package br.sistemalojaroupas.product;

import static br.sistemalojaroupas.common.BusinessException.invalid;
import static br.sistemalojaroupas.common.BusinessException.notFound;

import br.sistemalojaroupas.activity.Activity.Kind;
import br.sistemalojaroupas.activity.ActivityService;
import br.sistemalojaroupas.auth.AccessService;
import br.sistemalojaroupas.catalog.*;
import br.sistemalojaroupas.common.PageResponse;
import br.sistemalojaroupas.common.Text;
import br.sistemalojaroupas.product.StockMovement.Type;
import jakarta.persistence.criteria.Predicate;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository products;
    private final StockMovementRepository movements;
    private final StockService stock;
    private final BrandRepository brands;
    private final ColorRepository colors;
    private final CategoryRepository categories;
    private final AccessService access;
    private final ActivityService activities;

    public record ProductForm(
            @NotBlank(message = "Informe a descrição") @Size(max = 120, message = "Use até 120 caracteres") String description,
            @NotNull(message = "Selecione a categoria") Long categoryId,
            @NotNull(message = "Selecione a marca") Long brandId,
            @NotNull(message = "Selecione a cor") Long colorId,
            @NotBlank(message = "Selecione o tamanho") String size,
            @NotNull(message = "Informe o custo") @PositiveOrZero(message = "Custo inválido")
            @Digits(integer = 8, fraction = 2, message = "Custo inválido") BigDecimal costPrice,
            @NotNull(message = "Informe o preço") @Positive(message = "Preço inválido")
            @Digits(integer = 8, fraction = 2, message = "Preço inválido") BigDecimal salePrice,
            @PositiveOrZero(message = "Quantidade inválida") @Max(value = 99999, message = "Quantidade inválida") int quantity,
            @PositiveOrZero(message = "Mínimo inválido") @Max(value = 99999, message = "Mínimo inválido") int minQuantity) {
    }

    public record StockForm(
            @NotNull(message = "Escolha o tipo") Type type,
            @PositiveOrZero(message = "Quantidade inválida") @Max(value = 99999, message = "Quantidade inválida") int quantity,
            @Size(max = 160) String reason) {
    }

    public record Filter(String q, Long category, Long brand, Long color, String size, String stock) {
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductView> search(Filter filter, String sort, int page, int size) {
        boolean cost = canSeeCost();
        return PageResponse.of(products.findAll(matching(filter), PageResponse.request(page, size, order(sort))),
                p -> ProductView.of(p, cost));
    }

    @Transactional(readOnly = true)
    public List<Product> export(Filter filter) {
        return products.findAll(matching(filter), order("name"));
    }

    @Transactional(readOnly = true)
    public ProductView get(Long id) {
        return ProductView.of(find(id), canSeeCost());
    }

    @Transactional(readOnly = true)
    public List<StockMovement> movements(Long id) {
        return movements.findTop30ByProductIdOrderByIdDesc(find(id).getId());
    }

    public ProductView create(ProductForm form) {
        Product product = products.save(fill(new Product(), form));
        if (form.quantity() > 0) {
            stock.move(product, Type.ENTRY, form.quantity(), "Estoque inicial", access.current().displayName());
        }
        activities.record(Kind.PRODUCT_CREATED, product.getDescription() + " entrou no catálogo", product.getId());
        return ProductView.of(product, true);
    }

    /** A quantidade não muda aqui: ela passa sempre por {@link #moveStock}, que deixa registro. */
    public ProductView update(Long id, ProductForm form) {
        return ProductView.of(fill(find(id), form), true);
    }

    public ProductView moveStock(Long id, StockForm form) {
        Product product = stock.lock(id);
        int delta = switch (form.type()) {
            case ENTRY -> form.quantity();
            case LOSS -> -form.quantity();
            case ADJUSTMENT -> form.quantity() - product.getQuantity();
            default -> throw invalid("Este tipo de movimento é gerado pelas vendas.");
        };
        if (delta == 0) throw invalid("Essa movimentação não muda o estoque.");
        stock.move(product, form.type(), delta, form.reason(), access.current().displayName());
        return ProductView.of(product, true);
    }

    public void delete(Long id) {
        find(id).setActive(false);
    }

    private Product fill(Product product, ProductForm form) {
        Category category = categories.findById(form.categoryId())
                .orElseThrow(() -> notFound("Categoria não encontrada."));
        if (!category.getSizeChart().getSizes().contains(form.size())) {
            throw invalid("O tamanho %s não existe na grade de %s.".formatted(form.size(), category.getName()));
        }
        product.setDescription(form.description().trim());
        product.setCategory(category);
        product.setBrand(brands.findById(form.brandId()).orElseThrow(() -> notFound("Marca não encontrada.")));
        product.setColor(colors.findById(form.colorId()).orElseThrow(() -> notFound("Cor não encontrada.")));
        product.setSize(form.size());
        product.setCostPrice(form.costPrice());
        product.setSalePrice(form.salePrice());
        product.setMinQuantity(form.minQuantity());
        return product;
    }

    private Product find(Long id) {
        return products.findById(id).filter(Product::isActive)
                .orElseThrow(() -> notFound("Produto não encontrado."));
    }

    private boolean canSeeCost() {
        return access.can("PRODUCT", "DASHBOARD");
    }

    private static Sort order(String sort) {
        return switch (sort) {
            case "price" -> Sort.by("salePrice", "id");
            case "-price" -> Sort.by("salePrice").descending().and(Sort.by("id"));
            case "stock" -> Sort.by("quantity", "id");
            case "recent" -> Sort.by("id").descending();
            default -> Sort.by("searchText", "id");
        };
    }

    private static Specification<Product> matching(Filter f) {
        return (root, query, cb) -> {
            List<Predicate> all = new ArrayList<>();
            all.add(cb.isTrue(root.get("active")));
            if (Text.hasText(f.q())) {
                String pattern = Text.contains(f.q());
                List<Predicate> any = new ArrayList<>();
                any.add(cb.like(root.get("searchText"), pattern, '\\'));
                any.add(cb.like(cb.lower(root.get("brand").get("name")), pattern, '\\'));
                String code = f.q().trim().replace("#", "");
                if (code.matches("\\d{1,15}")) any.add(cb.equal(root.get("id"), Long.valueOf(code)));
                all.add(cb.or(any.toArray(Predicate[]::new)));
            }
            if (f.category() != null) all.add(cb.equal(root.get("category").get("id"), f.category()));
            if (f.brand() != null) all.add(cb.equal(root.get("brand").get("id"), f.brand()));
            if (f.color() != null) all.add(cb.equal(root.get("color").get("id"), f.color()));
            if (Text.hasText(f.size())) all.add(cb.equal(root.get("size"), f.size()));
            if ("low".equals(f.stock())) all.add(cb.le(root.<Integer>get("quantity"), root.<Integer>get("minQuantity")));
            if ("out".equals(f.stock())) all.add(cb.equal(root.get("quantity"), 0));
            if ("available".equals(f.stock())) all.add(cb.gt(root.<Integer>get("quantity"), 0));
            return cb.and(all.toArray(Predicate[]::new));
        };
    }
}
