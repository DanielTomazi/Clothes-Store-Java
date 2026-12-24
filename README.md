# UniSales, sistema de gestão para lojas de roupas

Aplicação web para o dia a dia de uma loja de roupas: caixa, estoque, clientes, cupons, equipe e resultados.
O front-end é feito em **Angular** e a API em **Java com Spring Boot**.

O projeto nasceu como trabalho semestral da Universidade Nove de Julho, em Java Swing. Esta versão substitui
o programa de desktop por um site que funciona no computador e no celular.

![Painel com meta do mês, gráfico de faturamento e indicadores](docs/painel.png)

## Telas

### Login

![Tela de login com tecido violeta animado](docs/login.png)

O tecido à esquerda é uma simulação física em WebGL que reage ao mouse. O funcionário entra com o e-mail e o CPF
no primeiro acesso, e o sistema exige a criação de uma senha nova antes de continuar.

### Painel

A fita métrica mostra quanto da meta do mês já foi vendido e projeta o fechamento no ritmo atual. Os blocos podem ser
arrastados, escondidos e reordenados em **Personalizar**, e o ícone de olho esconde os valores quando há
clientes por perto. O gráfico também pode ser visto como tabela.

O tema escuro vale para todas as telas:

![Painel no tema escuro](docs/painel-escuro.png)

### Vender

![Caixa com catálogo de peças e carrinho](docs/vender.png)

O caixa busca por nome, marca ou código da peça. Um leitor de código de barras funciona direto no campo de busca.
`F2` volta para a busca e `F4` abre o pagamento. O carrinho não deixa vender mais do que existe no estoque.

![Recibo da venda concluída com desconto de cupom](docs/recibo.png)

O pagamento aceita Pix, crédito parcelado, débito, dinheiro com cálculo de troco e dinheiro combinado com crédito.
Ao finalizar, o recibo pode ser impresso.

### Produtos

![Catálogo de produtos com filtros](docs/produtos.png)

Cada peça é desenhada na cor cadastrada, sem precisar de foto. Há filtros por categoria, marca, tamanho, cor e
situação do estoque, além de exportação para CSV.

![Detalhes de um produto com etiqueta e histórico de estoque](docs/produto.png)

Os detalhes mostram custo, margem e o histórico de estoque: quem movimentou, quando e por quê.

### Clientes

![Ficha de cliente com nível de fidelidade e últimas compras](docs/cliente.png)

A ficha reúne contato, últimas compras e o nível de fidelidade, calculado pelo total comprado.

### Busca rápida

![Busca rápida aberta sobre o painel](docs/busca.png)

`Ctrl K` abre a busca em qualquer tela.

### Celular

![Painel, caixa, carrinho e clientes no celular](docs/celular.png)

No celular, o menu vai para a base da tela, as tabelas viram listas e as janelas sobem de baixo para cima.

## O que mais o sistema faz

- **Cargos e permissões:** cada cargo libera só o que a pessoa precisa, e a API confere a permissão em cada pedido.
- **Cancelamento de venda:** exige um motivo e devolve as peças ao estoque e o uso do cupom.
- **Cupons:** desconto em porcentagem ou valor fixo, com validade, valor mínimo e limite de uso.
- **Avisos em tempo real:** vendas e estoque baixo aparecem no sino sem recarregar a página.
- **Endereço pelo CEP:** o cadastro de funcionários preenche rua, bairro e cidade.

## Como rodar

Você precisa do **Java 21** ou mais novo e do **Node.js** em uma versão aceita pelo Angular 22 (24.15 ou 26, por exemplo).
O Maven não precisa ser instalado.

Em um terminal, suba a API:

```bash
cd backend
sh mvnw spring-boot:run
```

No Windows, use `.\mvnw.cmd spring-boot:run`.

Em outro terminal, suba o site:

```bash
cd frontend
npm install
npm start
```

Abra <http://localhost:4200> e entre com usuário `admin` e senha `admin`.

> Troque a senha do administrador antes de usar o sistema com dados reais.

Na primeira execução, a loja é preenchida com produtos, clientes e vendas fictícios. Para começar vazia, defina
`APP_DEMO_DATA=false`. Os dados ficam em `backend/data`. Apague essa pasta para recomeçar.

### Configuração

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `PORT` | `8080` | Porta da API |
| `DB_URL` | arquivo em `./data/unisales` | Endereço do banco H2 |
| `DB_USER` | `sa` | Usuário do banco |
| `DB_PASSWORD` | vazio | Senha do banco |
| `ADMIN_PASSWORD` | `admin` | Senha do administrador criada na primeira execução |
| `APP_DEMO_DATA` | `true` | Preenche a loja com dados fictícios |
| `COOKIE_SECURE` | `false` | Use `true` quando o site estiver em HTTPS |

### Testes e build

```bash
cd backend && sh mvnw test
cd frontend && npm run build
```

## Organização

```text
backend/    API em Spring Boot, com um pacote por assunto (sale, product, customer...)
frontend/   Site em Angular
  src/app/core     sessão, carrinho, tema e avisos
  src/app/ui       componentes reutilizados
  src/app/charts   gráficos em SVG
  src/app/pages    telas
docs/       imagens deste arquivo
```

## Créditos

Desenvolvimento:

- [Daniel Tomazi de Oliveira](https://github.com/DanielTomazi)

Documentação do projeto original:

- [Cynthia Rodrigues Di Poli Ribamar](https://github.com/cynthiaribamar)
- [Fernando Gonçalves Andrade Bilha](https://github.com/liinqy)
- [Paulo Henrique Silva Guimarães](https://github.com/PaulofrontHenrique)
- [Vitor Macedo Carvalho dos Santos](https://github.com/VitorMaced0)

Distribuído sob a licença [MIT](LICENSE).
