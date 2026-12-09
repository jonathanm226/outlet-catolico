# Integrações de pagamento e envio

O checkout usa Mercado Pago Checkout Pro e Melhor Envio por Edge Functions Supabase. Credenciais privadas nunca devem ser publicadas no HTML, JavaScript do navegador, Git ou chat. O painel armazena as credenciais cifradas no banco e só exibe se estão configuradas.

## Usar pelo VS Code

Abra esta pasta como workspace e instale as extensões recomendadas quando o VS Code solicitar. As tarefas estão disponíveis em **Terminal → Run Task** (ou `Ctrl+Shift+P` → **Tasks: Run Task**): login, vínculo do projeto, lista/validação de migrations e publicação individual das Edge Functions. As migrations SQL são aplicadas manualmente pelo SQL Editor do painel Supabase.

O Supabase CLI foi instalado no Windows em `%LOCALAPPDATA%\Programs\Supabase\supabase.exe` e adicionado ao PATH do usuário. Feche e reabra o VS Code para que os terminais e tarefas reconheçam o comando `supabase`; confirme com `supabase --version`. A instalação foi verificada a partir do release oficial do Supabase CLI. Para desenvolvimento local com `supabase start` ou `supabase status`, instale e inicie Docker Desktop; Docker não é necessário para autenticar, vincular o projeto ou publicar funções.

Execute a tarefa **Supabase: Login** para autenticar pelo fluxo oficial. Não cole tokens no chat nem os salve no workspace. Depois, execute **Supabase: Vincular projeto Outlet Catolico**; o CLI pode solicitar a senha do banco, que deve ser informada somente no prompt local. A autenticação e o vínculo ainda precisam ser concluídos pela pessoa que tem acesso ao projeto.

As tarefas `Supabase: Listar migrations remotas` e `Supabase: Validar SQL remoto` consultam o projeto vinculado; as tarefas `Supabase: Publicar ...` alteram o projeto remoto. Aplique migrations SQL manualmente no painel, como descrito abaixo. A integração GitHub usa o painel Source Control do VS Code; autentique-se pela conta do VS Code e revise as alterações antes de fazer commit ou push. Não salve tokens em `.vscode/settings.json`.

## 1. Publicar o backend

O projeto Supabase usado pelo site é `doecoosuqibzdsyadsyg`. Com o Supabase CLI instalado:

```powershell
supabase login
supabase link --project-ref doecoosuqibzdsyadsyg
supabase functions deploy manage-integrations
supabase functions deploy quote-shipping
supabase functions deploy create-payment
supabase functions deploy mercadopago-webhook
supabase functions deploy melhor-envio-oauth
supabase functions deploy create-shipping-label
```

As alterações de banco ficam versionadas em `supabase/migrations/`, mas não são executadas pelo GitHub. Para aplicá-las, abra cada arquivo de migration no VS Code, copie seu SQL para o **SQL Editor** do projeto correto no painel Supabase e execute os arquivos em ordem. Confira o resultado antes de seguir para o próximo arquivo. A migration `202612090003_product_categories.sql` adiciona as categorias da vitrine e deve ser aplicada depois das migrations anteriores. Não execute também `supabase db push`: a execução manual pelo SQL Editor não atualiza automaticamente o histórico de migrations do CLI, que pode continuar indicando esses arquivos como pendentes.

## Categorias da vitrine

O cadastro permite selecionar mais de uma categoria ou subcategoria para o mesmo produto. Os caminhos ficam gravados na coluna `categorias` de `public.outlet_produtos`, por exemplo `Acessórios Religiosos > Pulseiras > Masculina`. Produtos existentes recebem uma lista vazia na migration e precisam ser editados para aparecer nos filtros por categoria. Para uma pulseira unissex, selecione as opções Masculina e Feminina.

Configure os secrets obrigatórios antes de usar as funções:

```powershell
supabase secrets set INTEGRATION_ENCRYPTION_KEY=CHAVE_BASE64_DE_32_BYTES
```

Gere uma chave de cifragem exclusiva para este projeto e mantenha uma cópia segura. Exemplo no PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Configure o valor produzido como `INTEGRATION_ENCRYPTION_KEY`; não o salve nos arquivos do site. O Supabase fornece `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` ao runtime das Edge Functions. Não publique a service role key.

O arquivo `supabase/config.toml` desativa a verificação JWT automática no gateway para estas funções. As funções administrativas validam manualmente a sessão Supabase e `outlet_admins`; o webhook valida assinatura e consulta o pagamento no Mercado Pago. Mantenha essas validações no código.

## 2. Criar e autorizar o administrador

1. Crie um usuário em **Supabase → Authentication → Users**.
2. Autorize o usuário no **SQL Editor**, substituindo pelo UUID do usuário:

```sql
insert into public.outlet_admins (user_id)
values ('UUID-DO-USUARIO-AUTORIZADO');
```

3. Entre no painel e faça login na seção **Relatório de Vendas**. A aba **Integrações** só permite gravar credenciais para esse usuário autorizado.

## 3. Configurar Mercado Pago de teste

1. Crie/acesse uma conta de vendedor de teste e use o Access Token de teste iniciado por `TEST-`.
2. No painel, abra **Integrações**, selecione **Teste**, informe o Access Token, segredo do Webhook e URL HTTPS publicada da loja. As credenciais são cifradas no servidor; os campos secretos são limpos após salvar.
3. Cadastre no Mercado Pago a URL de notificação:

   `https://doecoosuqibzdsyadsyg.supabase.co/functions/v1/mercadopago-webhook`

4. Copie a chave secreta de assinatura do Webhook para o campo **Segredo do Webhook** do painel.
5. Use uma conta compradora de teste e os meios de pagamento de teste oferecidos pelo Mercado Pago. O estoque só é baixado depois de confirmação assinada e consulta do pagamento aprovado.

O endereço de retorno é derivado da URL da loja configurada. O retorno visual ao site não confirma pagamento: a confirmação válida vem do Webhook.

## 4. Configurar Melhor Envio Sandbox

1. Crie uma conta no [Sandbox do Melhor Envio](https://sandbox.melhorenvio.com.br/) e um aplicativo em sua Área Dev.
2. Na tela de integração do painel, selecione **Sandbox**, informe Client ID, Client Secret, CEP de origem, e-mail de suporte e os dados cadastrais completos do remetente.
3. Cadastre como callback OAuth exatamente a URL exibida no painel, normalmente:

   `https://doecoosuqibzdsyadsyg.supabase.co/functions/v1/melhor-envio-oauth`

4. Salve a configuração e use **Conectar Melhor Envio** na seção **Relatório de Vendas**. A autorização solicita apenas cálculo, criação/compra de frete, geração e impressão de etiquetas.
5. Cadastre peso e dimensões dos produtos no painel; sem esses dados não há cotação.

Como o fluxo de etiqueta envia NF-e, o remetente deve informar CNPJ e inscrição estadual ou `Isento`; deixe CPF do remetente em branco. Os dados ficam cifrados junto com a configuração.

## 5. Roteiro de teste

- [ ] A aba Integrações mostra credenciais configuradas sem revelar seus valores.
- [ ] O checkout calcula opções de frete para um CEP válido e recusa produtos sem dimensões.
- [ ] O Mercado Pago cria a preferência e abre o checkout de sandbox.
- [ ] O pedido aparece como pendente no relatório.
- [ ] Um Webhook inválido é rejeitado; um pagamento de teste aprovado e verificado atualiza o pedido e baixa estoque uma única vez.
- [ ] Pagamentos pendentes/recusados não baixam estoque.
- [ ] Uma compra de frete de teste cria a etiqueta e um link de impressão.

**Atenção:** comprar um frete pode consumir saldo mesmo em sandbox. Verifique a conta/ambiente e confirme antes de prosseguir. Etapas externas sem confirmação (compra/geração/impressão) são bloqueadas para evitar cobranças duplicadas; confira o painel do provedor antes de qualquer recuperação manual.

## 6. Publicação em produção

Depois de concluir os testes, configure as credenciais de produção no painel, altere o ambiente do Mercado Pago para **Produção**, use um aplicativo/conta Melhor Envio de produção e autorize essa conta novamente. Configure a URL HTTPS pública definitiva. As contas, tokens, saldos e autorizações de sandbox e produção são separados. Não faça a troca antes de testar Webhook, estoque, endereço do remetente, dados fiscais e etiqueta.

## Fotos de produtos

O painel envia novas fotos ao bucket público `produtos` do Supabase Storage. Configure leitura pública e permita upload apenas por sessões administrativas; não habilite upload anônimo. A vitrine carrega as imagens sob demanda e o painel migra fotos Base64 antigas ao salvar o produto.
