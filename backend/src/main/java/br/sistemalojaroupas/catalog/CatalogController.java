package br.sistemalojaroupas.catalog;

import static br.sistemalojaroupas.common.BusinessException.conflict;
import static br.sistemalojaroupas.common.BusinessException.notFound;

import br.sistemalojaroupas.product.ProductRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Marcas, cores, categorias e grades de tamanho. */
@RestController
@Transactional
@RequestMapping("/api/catalog")
@RequiredArgsConstructor
public class CatalogController {

    private static final long NEW = -1L;
    private static final String IN_USE = "Há produtos usando este item. Altere os produtos antes de excluir.";

    private final BrandRepository brands;
    private final ColorRepository colors;
    private final CategoryRepository categories;
    private final SizeChartRepository sizeCharts;
    private final ProductRepository products;

    public record Catalog(List<Brand> brands, List<Color> colors, List<Category> categories,
                          List<SizeChart> sizeCharts) {
    }

    public record BrandForm(@NotBlank(message = "Informe o nome") @Size(max = 60) String name) {
    }

    public record ColorForm(@NotBlank(message = "Informe o nome") @Size(max = 60) String name,
                            @NotNull @Pattern(regexp = "#[0-9a-fA-F]{6}", message = "Cor inválida") String hex) {
    }

    public record CategoryForm(@NotBlank(message = "Informe o nome") @Size(max = 60) String name,
                               @NotNull(message = "Escolha a silhueta") Garment garment,
                               @NotNull(message = "Escolha a grade") Long sizeChartId) {
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Catalog all() {
        Sort byName = Sort.by("name");
        return new Catalog(brands.findAll(byName), colors.findAll(byName), categories.findAll(byName),
                sizeCharts.findAll());
    }

    @PostMapping("/brands")
    @PreAuthorize("@access.can('PRODUCT')")
    public Brand createBrand(@Valid @RequestBody BrandForm form) {
        return saveBrand(new Brand(), form);
    }

    @PutMapping("/brands/{id}")
    @PreAuthorize("@access.can('PRODUCT')")
    public Brand updateBrand(@PathVariable Long id, @Valid @RequestBody BrandForm form) {
        return saveBrand(brands.findById(id).orElseThrow(() -> notFound("Marca não encontrada.")), form);
    }

    @DeleteMapping("/brands/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@access.can('PRODUCT')")
    public void deleteBrand(@PathVariable Long id) {
        if (products.existsByBrandId(id)) throw conflict(IN_USE);
        brands.deleteById(id);
    }

    @PostMapping("/colors")
    @PreAuthorize("@access.can('PRODUCT')")
    public Color createColor(@Valid @RequestBody ColorForm form) {
        return saveColor(new Color(), form);
    }

    @PutMapping("/colors/{id}")
    @PreAuthorize("@access.can('PRODUCT')")
    public Color updateColor(@PathVariable Long id, @Valid @RequestBody ColorForm form) {
        return saveColor(colors.findById(id).orElseThrow(() -> notFound("Cor não encontrada.")), form);
    }

    @DeleteMapping("/colors/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@access.can('PRODUCT')")
    public void deleteColor(@PathVariable Long id) {
        if (products.existsByColorId(id)) throw conflict(IN_USE);
        colors.deleteById(id);
    }

    @PostMapping("/categories")
    @PreAuthorize("@access.can('PRODUCT')")
    public Category createCategory(@Valid @RequestBody CategoryForm form) {
        return saveCategory(new Category(), form);
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("@access.can('PRODUCT')")
    public Category updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryForm form) {
        Category category = categories.findById(id).orElseThrow(() -> notFound("Categoria não encontrada."));
        if (!category.getSizeChart().getId().equals(form.sizeChartId()) && products.existsByCategoryId(id)) {
            throw conflict("A grade não pode mudar enquanto houver produtos nesta categoria.");
        }
        return saveCategory(category, form);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("@access.can('PRODUCT')")
    public void deleteCategory(@PathVariable Long id) {
        if (products.existsByCategoryId(id)) throw conflict(IN_USE);
        categories.deleteById(id);
    }

    private Brand saveBrand(Brand brand, BrandForm form) {
        String name = form.name().trim();
        if (brands.existsByNameIgnoreCaseAndIdNot(name, idOf(brand.getId()))) {
            throw conflict("Esta marca já existe.");
        }
        brand.setName(name);
        return brands.save(brand);
    }

    private Color saveColor(Color color, ColorForm form) {
        String name = form.name().trim();
        if (colors.existsByNameIgnoreCaseAndIdNot(name, idOf(color.getId()))) {
            throw conflict("Esta cor já existe.");
        }
        color.setName(name);
        color.setHex(form.hex().toLowerCase());
        return colors.save(color);
    }

    private Category saveCategory(Category category, CategoryForm form) {
        String name = form.name().trim();
        if (categories.existsByNameIgnoreCaseAndIdNot(name, idOf(category.getId()))) {
            throw conflict("Esta categoria já existe.");
        }
        category.setName(name);
        category.setGarment(form.garment());
        category.setSizeChart(sizeCharts.findById(form.sizeChartId())
                .orElseThrow(() -> notFound("Grade de tamanhos não encontrada.")));
        return categories.save(category);
    }

    private static Long idOf(Long id) {
        return id == null ? NEW : id;
    }
}
