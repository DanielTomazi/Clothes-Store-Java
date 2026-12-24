package br.sistemalojaroupas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:test", "app.admin-password=admin"})
@AutoConfigureMockMvc
class StoreApiTest {

    private static final int MISSING_ID = 999_999;

    @Autowired
    MockMvc mvc;

    MockHttpSession admin;

    @BeforeEach
    void enter() throws Exception {
        admin = login("admin", "admin");
    }

    @Test
    void recusaQuemNaoEntrou() throws Exception {
        mvc.perform(get("/api/products")).andExpect(status().isUnauthorized());
    }

    @Test
    void recusaRequisicaoSemTokenCsrf() throws Exception {
        mvc.perform(delete("/api/products/1").session(admin)).andExpect(status().isForbidden());
    }

    @Test
    void bloqueiaLoginDepoisDeCincoErros() throws Exception {
        for (int i = 0; i < 5; i++) tryLogin("invasor", "x").andExpect(status().isUnauthorized());
        tryLogin("invasor", "x").andExpect(status().isTooManyRequests());
    }

    @Test
    void vendaBaixaEstoqueECancelamentoDevolve() throws Exception {
        int product = createProduct(10, "100.00");
        // O mesmo produto em duas linhas precisa ser somado.
        String sale = send(post("/api/sales"), """
                {"items":[{"productId":%d,"quantity":2},{"productId":%d,"quantity":1}],"payment":"MONEY","cashReceived":350}
                """.formatted(product, product))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.total").value(300.0))
                .andExpect(jsonPath("$.change").value(50.0))
                .andExpect(jsonPath("$.sellerName").value("Administrador"))
                .andReturn().getResponse().getContentAsString();
        assertThat(quantity(product)).isEqualTo(7);

        int id = JsonPath.read(sale, "$.id");
        send(post("/api/sales/" + id + "/cancel"), "{\"reason\":\"Teste\"}").andExpect(status().isOk());
        assertThat(quantity(product)).isEqualTo(10);
        send(post("/api/sales/" + id + "/cancel"), "{\"reason\":\"Teste\"}").andExpect(status().isConflict());
        assertThat(quantity(product)).isEqualTo(10);
    }

    @Test
    void naoVendeMaisDoQueTemNemAceitaDinheiroAMenos() throws Exception {
        int product = createProduct(2, "50.00");
        sell(product, 3, "\"payment\":\"PIX\"").andExpect(status().isConflict());
        sell(product, 1, "\"payment\":\"MONEY\",\"cashReceived\":20").andExpect(status().isUnprocessableContent());
        sell(product, 1, "\"payment\":\"CREDIT\",\"installments\":0").andExpect(status().isUnprocessableContent());
        sell(product, 1, "\"payment\":\"PIX\",\"expectedTotal\":45").andExpect(status().isConflict());
        assertThat(quantity(product)).isEqualTo(2);
    }

    @Test
    void aplicaCupomNaVenda() throws Exception {
        int product = createProduct(5, "200.00");
        sell(product, 1, "\"payment\":\"PIX\",\"couponCode\":\"bemvindo10\"")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.discount").value(20.0))
                .andExpect(jsonPath("$.total").value(180.0));
        sell(product, 1, "\"payment\":\"PIX\",\"couponCode\":\"INVERNO15\"")
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void naoAceitaCpfInvalidoNemRepetido() throws Exception {
        send(post("/api/customers"), "{\"name\":\"Teste\",\"cpf\":\"111.111.111-11\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.cpf").value("CPF inválido"));
        String existing = read("/api/customers?q=ana", "$.items[0].cpf");
        send(post("/api/customers"), "{\"name\":\"Teste\",\"cpf\":\"%s\"}".formatted(existing))
                .andExpect(status().isConflict());
    }

    @Test
    void buscaIgnoraAcentosEEscapaCuringas() throws Exception {
        mvc.perform(get("/api/products").param("q", "calca").session(admin))
                .andExpect(jsonPath("$.total").value(4));
        mvc.perform(get("/api/products").param("q", "%").session(admin))
                .andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void cargoLimitaOAcessoESenhaInicialPrecisaSerTrocada() throws Exception {
        String cpf = read("/api/employees", "$[?(@.name=='Letícia Campos')].cpf").replaceAll("\\D", "");
        MockHttpSession seller = login("leticia.campos@example.com", cpf);
        mvc.perform(get("/api/sales").session(seller)).andExpect(status().isForbidden());

        mvc.perform(post("/api/auth/password").session(seller).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"%s\",\"newPassword\":\"nova-senha-1\"}".formatted(cpf)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/sales").session(seller)).andExpect(status().isOk());
        mvc.perform(get("/api/employees").session(seller)).andExpect(status().isForbidden());
        mvc.perform(get("/api/dashboard").session(seller)).andExpect(status().isForbidden());
        mvc.perform(get("/api/products").session(seller))
                .andExpect(jsonPath("$.items[0].costPrice").isEmpty());
    }

    @Test
    void painelSomaOMesmoFaturamentoEmTodosOsGraficos() throws Exception {
        String body = mvc.perform(get("/api/dashboard?days=30").session(admin))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        double revenue = JsonPath.<Number>read(body, "$.revenue.current").doubleValue();
        assertThat(revenue).isPositive();
        assertThat(sum(body, "$.series[*].revenue")).isCloseTo(revenue, org.assertj.core.data.Offset.offset(0.01));
        assertThat(sum(body, "$.payments[*].revenue")).isCloseTo(revenue, org.assertj.core.data.Offset.offset(0.01));
        // Os itens arredondam o desconto rateado, então cabe uma diferença de centavos.
        assertThat(sum(body, "$.categories[*].revenue")).isCloseTo(revenue, org.assertj.core.data.Offset.offset(1.0));
    }

    @Test
    void exportaCsvENaoEncontraIdInexistente() throws Exception {
        mvc.perform(get("/api/sales/export").session(admin)).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"vendas.csv\""));
        mvc.perform(get("/api/products/" + MISSING_ID).session(admin)).andExpect(status().isNotFound());
    }

    private int createProduct(int quantity, String price) throws Exception {
        String catalog = mvc.perform(get("/api/catalog").session(admin)).andReturn().getResponse().getContentAsString();
        String created = send(post("/api/products"), """
                {"description":"Peça de teste","categoryId":%s,"brandId":%s,"colorId":%s,"size":"%s",
                 "costPrice":10,"salePrice":%s,"quantity":%d,"minQuantity":1}
                """.formatted(JsonPath.read(catalog, "$.categories[0].id"), JsonPath.read(catalog, "$.brands[0].id"),
                JsonPath.read(catalog, "$.colors[0].id"),
                JsonPath.read(catalog, "$.categories[0].sizeChart.sizes[0]"), price, quantity))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(created, "$.id");
    }

    private ResultActions sell(int product, int quantity, String rest) throws Exception {
        return send(post("/api/sales"),
                "{\"items\":[{\"productId\":%d,\"quantity\":%d}],%s}".formatted(product, quantity, rest));
    }

    private int quantity(int product) throws Exception {
        return Integer.parseInt(read("/api/products/" + product, "$.quantity"));
    }

    private String read(String url, String path) throws Exception {
        String body = mvc.perform(get(url).session(admin)).andReturn().getResponse()
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        return JsonPath.read(body, path).toString();
    }

    private static double sum(String body, String path) {
        return JsonPath.<java.util.List<Number>>read(body, path).stream().mapToDouble(Number::doubleValue).sum();
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String json) throws Exception {
        return mvc.perform(request.session(admin).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions tryLogin(String user, String password) throws Exception {
        return mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(user, password)));
    }

    private MockHttpSession login(String user, String password) throws Exception {
        return (MockHttpSession) tryLogin(user, password).andExpect(status().isOk())
                .andReturn().getRequest().getSession();
    }
}
