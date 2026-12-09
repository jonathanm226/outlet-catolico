<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Espaço Outlet Católico</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap');

        :root {
            --brand-burgundy: #7C1826;
            --brand-gold: #C09A53;
            --brand-text-dark: #333333;
            --brand-text-brown: #8C6A3E;
            --bg-light: #F8F9FA;
            --card-bg: #FFFFFF;
            --border-color: #E9ECEF;
            --danger-red: #DC3545;
            --success-green: #198754;
        }

        * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Montserrat', sans-serif; }
        body { background-color: var(--bg-light); color: var(--brand-text-dark); display: flex; flex-direction: column; min-height: 100vh; }

        header { background: var(--brand-burgundy); color: #FFF; padding: 15px 40px 0 40px; }
        .header-top { display: flex; justify-content: space-between; align-items: center; padding-bottom: 15px; }
        .header-icons { font-size: 1.3rem; color: var(--brand-gold); cursor: pointer; display: flex; gap: 20px; align-items: center; }
        
        .logo-container { text-align: center; color: var(--brand-gold); cursor: pointer; }
        .logo-container i { font-size: 2rem; margin-bottom: 5px; }
        .logo-container h1 { font-size: 1.2rem; font-weight: 700; letter-spacing: 2px; line-height: 1.2; text-transform: uppercase; }
        
        .cart-icon-wrapper { position: relative; cursor: pointer; }
        .cart-badge { position: absolute; top: -8px; right: -10px; background: var(--brand-gold); color: #000; font-size: 0.7rem; font-weight: 700; width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }

        .category-bar { background: #60121D; display: flex; justify-content: center; overflow-x: auto; white-space: nowrap; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        .category-bar button { background: none; border: none; color: #FFF; padding: 16px 25px; font-size: 0.9rem; font-weight: 600; cursor: pointer; border-right: 1px solid rgba(255,255,255,0.1); transition: background 0.2s; font-family: 'Montserrat', sans-serif; }
        .category-bar button:first-child { border-left: 1px solid rgba(255,255,255,0.1); }
        .category-bar button:hover, .category-bar button.active { background: var(--brand-gold); color: #000; }

        .sub-banner { background: #FFF; text-align: center; padding: 20px 15px; }
        .sub-banner h2 { color: var(--brand-text-brown); font-size: 1.3rem; font-weight: 700; }

        .marketing-section { background: linear-gradient(135deg, var(--brand-burgundy) 0%, #4a0e16 100%); color: #FFF; padding: 40px 20px; text-align: center; margin: 20px auto; max-width: 1200px; border-radius: 12px; box-shadow: 0 8px 20px rgba(0,0,0,0.1); }
        .marketing-section h3 { font-size: 1.8rem; color: var(--brand-gold); margin-bottom: 15px; }
        .marketing-section p { font-size: 1.1rem; line-height: 1.6; max-width: 800px; margin: 0 auto; color: #EEE; }

        .container { max-width: 1200px; margin: 20px auto; padding: 0 15px; flex: 1; width: 100%; }
        .view-section { display: none; animation: fadeIn 0.3s ease; }
        .view-section.active { display: block; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

        .store-filters { display: flex; gap: 15px; margin-bottom: 20px; background: #FFF; padding: 15px; border-radius: 10px; box-shadow: 0 2px 5px rgba(0,0,0,0.03); border: 1px solid var(--border-color); flex-wrap: wrap; }
        .filter-input { flex: 1; min-width: 250px; padding: 10px 15px; border: 1px solid #CCC; border-radius: 8px; font-size: 0.95rem; outline: none; }
        .filter-select { padding: 10px 15px; border: 1px solid #CCC; border-radius: 8px; font-size: 0.95rem; outline: none; background: #FFF; cursor: pointer; }

        .product-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 20px; margin-top: 15px; }
        .product-card { background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 12px; display: flex; flex-direction: column; position: relative; box-shadow: 0 2px 8px rgba(0,0,0,0.04); transition: transform 0.2s; overflow: hidden; }
        .product-card:hover { transform: translateY(-5px); box-shadow: 0 8px 15px rgba(0,0,0,0.08); }
        
        /* Galeria no card do produto */
        .product-img-wrapper { position: relative; width: 100%; height: 220px; background: #F1F3F5; border-bottom: 1px solid #EEE; overflow: hidden; cursor: zoom-in; }
        .product-img { width: 100%; height: 100%; object-fit: cover; display: block; transition: opacity 0.2s; }
        .card-gallery-nav { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.45); color: #FFF; border: none; width: 28px; height: 28px; border-radius: 50%; font-size: 0.75rem; cursor: pointer; z-index: 3; display: flex; align-items: center; justify-content: center; transition: 0.2s; }
        .card-gallery-nav:hover { background: var(--brand-burgundy); }
        .card-gallery-prev { left: 8px; }
        .card-gallery-next { right: 8px; }
        .card-gallery-dots { position: absolute; bottom: 8px; left: 0; right: 0; display: flex; justify-content: center; gap: 5px; z-index: 3; }
        .card-gallery-dot { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,0.6); border: 1px solid rgba(0,0,0,0.25); }
        .card-gallery-dot.active { background: var(--brand-gold); transform: scale(1.2); }

        .product-info { padding: 15px; display: flex; flex-direction: column; flex-grow: 1; justify-content: space-between; }
        .variant-selectors { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 10px 0; }
        .variant-selectors label { display: block; color: #666; font-size: 0.72rem; font-weight: 700; margin-bottom: 4px; }
        .variant-selectors select { width: 100%; padding: 8px; border: 1px solid #CCC; border-radius: 6px; background: #FFF; font-size: 0.82rem; }
        .badge-out { position: absolute; top: 10px; right: 10px; background: var(--danger-red); color: #FFF; font-size: 0.7rem; font-weight: 700; padding: 4px 8px; border-radius: 4px; z-index: 4; }
        .badge-promo { position: absolute; top: 10px; left: 10px; background: var(--brand-gold); color: #000; font-size: 0.7rem; font-weight: 700; padding: 4px 8px; border-radius: 4px; z-index: 4; }
        
        .btn-add-cart { background: var(--brand-burgundy); color: #FFF; border: none; width: 100%; padding: 12px; border-radius: 8px; font-weight: 700; cursor: pointer; margin-top: 15px; display: flex; align-items: center; justify-content: center; gap: 8px; transition: 0.2s; }
        .btn-add-cart:hover { background: #60121D; }

        /* Modal de Galeria Ampliada */
        .lightbox-img { width: 100%; max-height: 420px; object-fit: contain; background: #F8F9FA; border-radius: 8px; border: 1px solid #EEE; }
        .lightbox-thumbs { display: flex; gap: 8px; overflow-x: auto; margin-top: 10px; padding-bottom: 4px; justify-content: center; }
        .lightbox-thumb { width: 56px; height: 56px; object-fit: cover; border-radius: 6px; border: 2px solid transparent; cursor: pointer; opacity: 0.7; }
        .lightbox-thumb.active { border-color: var(--brand-burgundy); opacity: 1; }

        /* Modal do Carrinho / Conferência */
        .modal-overlay { display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.6); z-index: 2000; align-items: center; justify-content: center; padding: 15px; }
        .modal-overlay.active { display: flex; }
        .modal-content { background: #FFF; padding: 25px; border-radius: 12px; width: 100%; max-width: 600px; box-shadow: 0 10px 30px rgba(0,0,0,0.2); max-height: 90vh; overflow-y: auto; }
        
        .cart-item-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid #EEE; font-size: 0.9rem; }
        .checkout-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .checkout-grid .full-width { grid-column: 1 / -1; }
        .checkout-field label { display: block; font-size: 0.8rem; font-weight: 700; margin-bottom: 4px; color: #555; }
        .checkout-field input, .checkout-field select { width: 100%; padding: 10px; border: 1px solid #CCC; border-radius: 6px; font-size: 0.9rem; }
        .shipping-rate { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; margin-top: 8px; cursor: pointer; }
        .shipping-rate:has(input:checked) { border-color: var(--brand-burgundy); background: #fff8f8; }
        @media (max-width: 520px) { .checkout-grid { grid-template-columns: 1fr; } .checkout-grid .full-width { grid-column: auto; } }
        
        .contato-box { background: #FFF; padding: 40px; border-radius: 12px; text-align: center; border: 1px solid var(--border-color); }
        .contato-box h3 { color: var(--brand-burgundy); font-size: 1.8rem; margin-bottom: 15px; }
        .contato-box p { font-size: 1.1rem; color: #555; margin-bottom: 10px; }

        /* Banner de campanha */
        .hero { position: relative; max-width: 1200px; width: calc(100% - 30px); margin: 20px auto 0; border-radius: 12px; overflow: hidden; aspect-ratio: 1832 / 858; background: #4a0e16; box-shadow: 0 8px 20px rgba(0,0,0,0.1); }
        .hero-slide { position: absolute; inset: 0; opacity: 0; visibility: hidden; transition: opacity 0.8s ease, visibility 0.8s; cursor: pointer; }
        .hero-slide.active { opacity: 1; visibility: visible; }
        .hero-slide img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .hero-nav { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,0.35); color: #FFF; border: none; width: 40px; height: 40px; border-radius: 50%; font-size: 1.1rem; cursor: pointer; z-index: 3; }
        .hero-nav:hover, .hero-nav:focus-visible { background: rgba(124,24,38,0.9); outline: 2px solid var(--brand-gold); }
        .hero-prev { left: 12px; } .hero-next { right: 12px; }
        .hero-dots { position: absolute; bottom: 10px; left: 0; right: 0; display: flex; justify-content: center; gap: 8px; z-index: 3; }
        .hero-dots button { width: 10px; height: 10px; border-radius: 50%; border: 1px solid var(--brand-gold); background: transparent; cursor: pointer; padding: 0; }
        .hero-dots button.active { background: var(--brand-gold); }
        @media (max-width: 600px) { .hero-nav { width: 32px; height: 32px; } }

        footer { background: #1A1A1A; color: #FFF; text-align: center; padding: 20px; font-size: 0.85rem; margin-top: 40px; }
        footer span { color: var(--brand-gold); font-weight: bold; }
    </style>
</head>
<body>

    <header>
        <div class="header-top">
            <div class="header-icons" onclick="rolarParaVitrine()"><i class="fa-solid fa-magnifying-glass"></i></div>
            <div class="logo-container" onclick="navegar('inicio')">
                <i class="fa-solid fa-rose"></i>
                <h1>Espaço<br>Outlet Católico</h1>
            </div>
            <div class="header-icons">
                <div class="cart-icon-wrapper" onclick="abrirCarrinho()">
                    <i class="fa-solid fa-bag-shopping" style="font-size: 1.5rem; color: var(--brand-gold);"></i>
                    <span id="cart-counter" class="cart-badge">0</span>
                </div>
            </div>
        </div>
    </header>
    
    <div class="category-bar">
        <button class="cat-btn active" onclick="filtrarPorCategoria('', this)">Ver todas as categorias</button>
        <button class="cat-btn" onclick="filtrarPorCategoria('livro', this)">Livros</button>
        <button class="cat-btn" onclick="filtrarPorCategoria('imagem', this)">Imagens</button>
        <button class="cat-btn" onclick="filtrarPorCategoria('terço', this)">Terços</button>
        <button class="cat-btn" onclick="filtrarPorCategoria('infantil', this)">Infantil</button>
        <button class="cat-btn" onclick="filtrarPorCategoria('santuário', this)">Santuário</button>
        <button class="cat-btn" style="color: var(--brand-gold);" onclick="filtrarVitrine('estoque')"><i class="fa-solid fa-tag"></i> Apenas em Estoque</button>
    </div>

    <div class="hero" id="hero" aria-roledescription="carrossel" aria-label="Campanhas">
        <div class="hero-slide active" onclick="rolarParaVitrine()"><img src="imagem1.webp" alt="Espaço Outlet Católico: o verdadeiro Natal é o nascimento do Amor. Presentes especiais para celebrar a fé, a família e o verdadeiro sentido do Natal." width="1832" height="858"></div>
        <div class="hero-slide" onclick="rolarParaVitrine()"><img src="imagem2.webp" alt="Neste Natal, presenteie com fé! Presépios, imagens e presentes que levam o amor de Deus para cada lar." width="1832" height="858" loading="lazy"></div>
        <button class="hero-nav hero-prev" onclick="moverBanner(-1)" aria-label="Banner anterior"><i class="fa-solid fa-chevron-left"></i></button>
        <button class="hero-nav hero-next" onclick="moverBanner(1)" aria-label="Próximo banner"><i class="fa-solid fa-chevron-right"></i></button>
        <div class="hero-dots" id="hero-dots"></div>
    </div>

    <div class="sub-banner">
        <h2>Mais que artigos religiosos, sementes de evangelização!</h2>
    </div>

    <div class="container">
        <div id="payment-return-message" role="status" style="display:none; margin-bottom:15px; padding:14px; background:#FFF3CD; color:#664D03; border:1px solid #FFECB5; border-radius:8px;"></div>
        <section id="sec-inicio" class="view-section active">
            <div class="marketing-section">
                <h3>Artigos que inspiram a Fé</h3>
                <p>Encontre os melhores produtos católicos para vivenciar e propagar a sua fé diariamente. Peças selecionadas com carinho para abençoar o seu lar, presentear quem você ama e fortalecer a sua caminhada espiritual.</p>
            </div>

            <div class="store-filters">
                <input type="text" id="filtro-nome-loja" class="filter-input" placeholder="🔍 Pesquisar produtos..." onkeyup="filtrarVitrine()">
                <select id="filtro-ordem-loja" class="filter-select" onchange="filtrarVitrine()">
                    <option value="relevancia">Ordem de Relevância</option>
                    <option value="menor-preco">Menor Preço</option>
                    <option value="maior-preco">Maior Preço</option>
                    <option value="estoque">Apenas em Estoque</option>
                </select>
            </div>
            
            <div id="resultado-count" style="margin-bottom: 10px; font-size: 0.9rem; color: #666;">Carregando produtos...</div>
            <div id="product-grid" class="product-grid"></div>
        </section>

        <section id="sec-contato" class="view-section">
            <div class="contato-box">
                <i class="fa-brands fa-whatsapp" style="font-size: 4rem; color: #25D366; margin-bottom: 20px;"></i>
                <h3>Fale Conosco</h3>
                <p><strong>Telefone / WhatsApp:</strong> (31) 97247-8571</p>
                <p><strong>Endereço:</strong> Av. Coletora Artur Trindade, 1830 - Alterosas, Betim/MG</p>
            </div>
        </section>
    </div>

    <!-- MODAL DE GALERIA DO PRODUTO -->
    <div class="modal-overlay" id="modal-galeria-produto" onclick="if(event.target === this) fecharGaleriaProduto()">
        <div class="modal-content" style="max-width: 560px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #EEE; padding-bottom:10px; margin-bottom:12px;">
                <h3 id="galeria-produto-titulo" style="color:var(--brand-burgundy); font-size:1.05rem;">Produto</h3>
                <button type="button" onclick="fecharGaleriaProduto()" style="background:none; border:none; font-size:1.5rem; cursor:pointer; color:#999;">&times;</button>
            </div>
            <div style="position:relative;">
                <img id="galeria-produto-principal" class="lightbox-img" src="" alt="Foto do produto">
                <button type="button" id="galeria-btn-prev" class="card-gallery-nav card-gallery-prev" style="width:36px; height:36px;" onclick="navegarModalGaleria(-1)"><i class="fa-solid fa-chevron-left"></i></button>
                <button type="button" id="galeria-btn-next" class="card-gallery-nav card-gallery-next" style="width:36px; height:36px;" onclick="navegarModalGaleria(1)"><i class="fa-solid fa-chevron-right"></i></button>
            </div>
            <div id="galeria-produto-thumbs" class="lightbox-thumbs"></div>
            <div id="galeria-produto-acao" style="margin-top:15px;"></div>
        </div>
    </div>

    <!-- MODAL DE CONFERÊNCIA DO CARRINHO -->
    <div class="modal-overlay" id="modal-carrinho">
        <div class="modal-content">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #EEE; padding-bottom:10px; margin-bottom:15px;">
                <h3 style="color:var(--brand-burgundy);"><i class="fa-solid fa-basket-shopping"></i> Conferência do Carrinho</h3>
                <button onclick="fecharCarrinho()" style="background:none; border:none; font-size:1.4rem; cursor:pointer; color:#999;">&times;</button>
            </div>
            
            <div id="carrinho-itens-lista" style="max-height: 250px; overflow-y:auto; margin-bottom:15px;">
                <!-- Itens injetados via JS -->
            </div>

            <div style="display:flex; justify-content:space-between; font-weight:700; font-size:1.2rem; border-top: 2px solid #EEE; padding-top:15px; margin-bottom:20px;">
                <span>Total do Pedido:</span>
                <span id="carrinho-total-geral" style="color:var(--brand-burgundy);">R$ 0,00</span>
            </div>

            <div style="display:flex; gap:10px;">
                <button onclick="fecharCarrinho()" style="flex:1; background:#EEE; border:none; padding:12px; border-radius:8px; font-weight:600; cursor:pointer;">Continuar Comprando</button>
                <button onclick="finalizarCompraWhatsApp()" style="flex:1; background:#25D366; color:#FFF; border:none; padding:12px; border-radius:8px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                    <i class="fa-brands fa-whatsapp"></i> Finalizar no WhatsApp
                </button>
            </div>
            <button onclick="iniciarCheckoutMercadoPago()" style="width:100%; margin-top:10px; background:#009EE3; color:#FFF; border:none; padding:12px; border-radius:8px; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                <i class="fa-solid fa-lock"></i> Pagar com Mercado Pago
            </button>
        </div>
    </div>

    <div class="modal-overlay" id="modal-checkout">
        <div class="modal-content">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #EEE; padding-bottom:10px; margin-bottom:15px;">
                <h3 style="color:var(--brand-burgundy);"><i class="fa-solid fa-truck-fast"></i> Entrega e pagamento</h3>
                <button type="button" onclick="fecharCheckout()" style="background:none; border:none; font-size:1.4rem; cursor:pointer; color:#999;" aria-label="Fechar">&times;</button>
            </div>
            <form id="form-checkout" onsubmit="finalizarCompraMercadoPago(event)">
                <div class="checkout-grid">
                    <div class="checkout-field full-width"><label for="checkout-nome">Nome completo *</label><input id="checkout-nome" autocomplete="name" maxlength="120" required></div>
                    <div class="checkout-field"><label for="checkout-email">E-mail *</label><input id="checkout-email" type="email" autocomplete="email" maxlength="254" required></div>
                    <div class="checkout-field"><label for="checkout-telefone">Telefone com DDD *</label><input id="checkout-telefone" type="tel" autocomplete="tel" inputmode="tel" required></div>
                    <div class="checkout-field full-width"><label for="checkout-cpf">CPF *</label><input id="checkout-cpf" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="000.000.000-00" required></div>
                    <div class="checkout-field"><label for="checkout-cep">CEP *</label><input id="checkout-cep" inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000" oninput="invalidarFreteCheckout()" required></div>
                    <div class="checkout-field"><label for="checkout-estado">UF *</label><input id="checkout-estado" maxlength="2" autocomplete="address-level1" required></div>
                    <div class="checkout-field full-width"><label for="checkout-endereco">Rua / Avenida *</label><input id="checkout-endereco" autocomplete="address-line1" maxlength="150" required></div>
                    <div class="checkout-field"><label for="checkout-numero">Número *</label><input id="checkout-numero" maxlength="20" required></div>
                    <div class="checkout-field"><label for="checkout-complemento">Complemento</label><input id="checkout-complemento" maxlength="100"></div>
                    <div class="checkout-field"><label for="checkout-bairro">Bairro *</label><input id="checkout-bairro" autocomplete="address-level3" maxlength="100" required></div>
                    <div class="checkout-field"><label for="checkout-cidade">Cidade *</label><input id="checkout-cidade" autocomplete="address-level2" maxlength="100" required></div>
                </div>
                <div style="margin-top:14px;">
                    <button type="button" id="checkout-calcular-frete" onclick="calcularFreteCheckout()" style="width:100%; background:#60121D; color:#FFF; border:none; padding:11px; border-radius:7px; font-weight:700; cursor:pointer;">
                        Calcular opções de frete
                    </button>
                    <div id="checkout-opcoes-frete" style="margin-top:8px;" aria-live="polite"></div>
                </div>
                <div style="display:flex; justify-content:space-between; border-top:2px solid #EEE; padding-top:14px; margin:15px 0; font-weight:700;">
                    <span id="checkout-resumo">Subtotal: R$ 0,00</span>
                    <span id="checkout-total" style="color:var(--brand-burgundy);">Total: R$ 0,00</span>
                </div>
                <p style="font-size:0.75rem; color:#666; margin-bottom:12px;">Seus dados de contato e entrega serão usados para processar o pedido e calcular/realizar o envio. O pagamento é processado com segurança pelo Mercado Pago.</p>
                <div style="display:flex; gap:10px;">
                    <button type="button" onclick="fecharCheckout()" style="flex:1; background:#EEE; border:none; padding:12px; border-radius:8px; font-weight:600; cursor:pointer;">Voltar</button>
                    <button type="submit" id="checkout-pagar" style="flex:1; background:#009EE3; color:#FFF; border:none; padding:12px; border-radius:8px; font-weight:700; cursor:pointer;">
                        Ir para o Mercado Pago
                    </button>
                </div>
            </form>
        </div>
    </div>

    <footer>
        &copy; 2026 Espaço Outlet Católico. Todos os direitos reservados.<br>
        Desenvolvido por <span>Neologic Tech Systems</span>
    </footer>

    <script>
        const SUPABASE_URL = "https://doecoosuqibzdsyadsyg.supabase.co";
        const SUPABASE_KEY = "sb_publishable_-30z4xAhwJPYmy1bfSEjCw_loKUe8uL";
        const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

        /* ======= BANNER DE CAMPANHA ======= */
        let bannerAtual = 0, bannerTimer = null;
        function mostrarBanner(i) {
            const slides = document.querySelectorAll('.hero-slide');
            bannerAtual = (i + slides.length) % slides.length;
            slides.forEach((sl, n) => sl.classList.toggle('active', n === bannerAtual));
            document.querySelectorAll('#hero-dots button').forEach((d, n) => d.classList.toggle('active', n === bannerAtual));
        }
        function moverBanner(passo) { mostrarBanner(bannerAtual + passo); iniciarBanner(); }
        function iniciarBanner() {
            clearInterval(bannerTimer);
            if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            bannerTimer = setInterval(() => mostrarBanner(bannerAtual + 1), 6000);
        }
        function rolarParaVitrine() { document.querySelector('.store-filters').scrollIntoView({ behavior: 'smooth' }); }
        document.addEventListener('DOMContentLoaded', () => {
            const dots = document.getElementById('hero-dots');
            document.querySelectorAll('.hero-slide').forEach((_, n) => {
                const b = document.createElement('button');
                b.setAttribute('aria-label', 'Ir para o banner ' + (n + 1));
                b.onclick = () => { mostrarBanner(n); iniciarBanner(); };
                dots.appendChild(b);
            });
            mostrarBanner(0);
            iniciarBanner();
            const hero = document.getElementById('hero');
            hero.addEventListener('mouseenter', () => clearInterval(bannerTimer));
            hero.addEventListener('mouseleave', iniciarBanner);
        });

        let todosProdutos = [];
        let carrinho = [];
        let categoriaAtual = '';
        let indiceFotoCard = {};
        let galeriaModalFotos = [];
        let galeriaModalIdx = 0;
        let observadorFotosVitrine = null;
        const capasProdutoEmCarregamento = new Map();
        const FOTO_PRODUTO_PLACEHOLDER = 'https://via.placeholder.com/400x400.png?text=Foto+Indisponível';

        /* ======= PROMOÇÕES: preço vigente ======= */
        function hojeISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
        function emPromocao(p) { return p.preco_promocional != null && Number(p.preco_promocional) > 0 && !!p.promocao_fim && p.promocao_fim >= hojeISO(); }
        function precoVigente(p) { return emPromocao(p) ? Number(p.preco_promocional) : Number(p.preco || 0); }
        function formatarDataBR(iso) { return iso ? iso.split('-').reverse().join('/') : '-'; }

        function obterFotosProduto(p) {
            let lista = [];
            if (Array.isArray(p.imagens_urls)) {
                lista = p.imagens_urls.filter(u => typeof u === 'string' && u.trim() !== '');
            } else if (typeof p.imagens_urls === 'string' && p.imagens_urls.trim() !== '') {
                try {
                    const parsed = JSON.parse(p.imagens_urls);
                    if (Array.isArray(parsed)) lista = parsed.filter(u => typeof u === 'string' && u.trim() !== '');
                } catch (_) {}
            }
            if (p.imagem_url && p.imagem_url.trim() !== '' && !lista.includes(p.imagem_url)) {
                lista.unshift(p.imagem_url);
            }
            return lista.length > 0 ? lista : [FOTO_PRODUTO_PLACEHOLDER];
        }

        async function carregarCapaProduto(p) {
            if (p._capaCarregada) return p.imagem_url || FOTO_PRODUTO_PLACEHOLDER;
            const chave = String(p.id);
            if (capasProdutoEmCarregamento.has(chave)) return capasProdutoEmCarregamento.get(chave);

            const carregamento = (async () => {
                const { data, error } = await _supabase
                    .from('outlet_produtos')
                    .select('imagem_url')
                    .eq('id', p.id)
                    .maybeSingle();
                if (error) throw error;
                p.imagem_url = data ? data.imagem_url : '';
                p._capaCarregada = true;
                return p.imagem_url || FOTO_PRODUTO_PLACEHOLDER;
            })();
            capasProdutoEmCarregamento.set(chave, carregamento);
            try {
                return await carregamento;
            } finally {
                capasProdutoEmCarregamento.delete(chave);
            }
        }

        function carregarFotosVisiveisVitrine() {
            if (observadorFotosVitrine) observadorFotosVitrine.disconnect();
            const imagens = document.querySelectorAll('#product-grid img[data-product-image-id]');
            const carregarImagem = async img => {
                const produto = todosProdutos.find(p => String(p.id) === img.dataset.productImageId);
                if (!produto) return;
                try {
                    const url = await carregarCapaProduto(produto);
                    if (img.isConnected) img.src = url;
                } catch (err) {
                    console.error('Erro ao carregar foto do produto:', err);
                    if (img.isConnected) img.src = FOTO_PRODUTO_PLACEHOLDER;
                }
                img.removeAttribute('data-product-image-id');
            };

            if (!('IntersectionObserver' in window)) {
                imagens.forEach(img => carregarImagem(img));
                return;
            }
            observadorFotosVitrine = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    observadorFotosVitrine.unobserve(entry.target);
                    carregarImagem(entry.target);
                });
            }, { rootMargin: '200px' });
            imagens.forEach(img => observadorFotosVitrine.observe(img));
        }

        async function carregarGaleriaProduto(p) {
            if (p._galeriaCarregada) return;
            const { data, error } = await _supabase
                .from('outlet_produtos')
                .select('imagem_url,imagens_urls')
                .eq('id', p.id)
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('Produto não encontrado ao carregar as fotos.');
            Object.assign(p, data, { _capaCarregada: true, _galeriaCarregada: true });
        }

        document.addEventListener("DOMContentLoaded", async () => {
            const paymentResult = new URLSearchParams(window.location.search).get('payment');
            const returnMessage = document.getElementById('payment-return-message');
            const paymentMessages = {
                success: 'Retorno do Mercado Pago recebido. A confirmação definitiva do pedido será atualizada após a validação segura da notificação de pagamento.',
                pending: 'Seu pagamento está em análise ou aguardando confirmação. Não é necessário refazer o pedido.',
                failure: 'O pagamento não foi concluído. Você pode tentar novamente pelo carrinho.'
            };
            if(paymentMessages[paymentResult]) {
                returnMessage.textContent = paymentMessages[paymentResult];
                returnMessage.style.display = 'block';
            }
            await carregarProdutos();
        });

        function navegar(secao) {
            document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
            if(secao === 'inicio') document.getElementById('sec-inicio').classList.add('active');
            else document.getElementById('sec-contato').classList.add('active');
        }

        async function carregarProdutos() {
            try {
                const { data, error } = await _supabase
                    .from('outlet_produtos')
                    .select('id,sku,nome,modelo,tamanho,cor,preco,estoque,peso_kg,comprimento_cm,largura_cm,altura_cm,preco_promocional,promocao_fim')
                    .order('id', { ascending: false });
                if (error) throw error;
                todosProdutos = data || [];
                filtrarVitrine();
            } catch (err) {
                console.error("Erro ao carregar produtos do banco:", err);
                const migracaoPendente = err.code === '42703' && /modelo|tamanho|cor/i.test(err.message || '');
                const mensagem = migracaoPendente
                    ? 'Aplique a migração de variantes no Supabase antes de carregar o catálogo.'
                    : 'Não foi possível carregar os produtos do banco de dados. Atualize a página ou verifique a conexão.';
                document.getElementById('resultado-count').textContent = migracaoPendente
                    ? 'Atualização do banco necessária.'
                    : 'Não foi possível carregar os produtos.';
                document.getElementById('product-grid').innerHTML =
                    `<p style="grid-column:1/-1; text-align:center; padding:40px; color:#842029;">${mensagem}</p>`;
            }
        }

        function filtrarPorCategoria(cat, btn) {
            document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
            if(btn) btn.classList.add('active');
            categoriaAtual = cat.toLowerCase();
            navegar('inicio');
            filtrarVitrine();
        }

        function filtrarVitrine(forcarOrdem = null) {
            const termo = document.getElementById('filtro-nome-loja').value.toLowerCase();
            let ordem = forcarOrdem || document.getElementById('filtro-ordem-loja').value;
            if(forcarOrdem) document.getElementById('filtro-ordem-loja').value = forcarOrdem;
            
            let filtrados = todosProdutos.filter(p => [p.nome, p.modelo, p.tamanho, p.cor, p.sku]
                .some(valor => (valor || '').toLowerCase().includes(termo)));
            if(categoriaAtual !== '') filtrados = filtrados.filter(p =>
                (p.modelo || p.nome || '').toLowerCase().includes(categoriaAtual));

            if (ordem === 'estoque') filtrados = filtrados.filter(p => (p.estoque || 0) > 0);

            const porModelo = new Map();
            filtrados.forEach(p => {
                const modelo = String(p.modelo || p.nome || '').trim();
                const chave = modelo.toLocaleLowerCase() || String(p.id);
                if (!porModelo.has(chave)) porModelo.set(chave, []);
                porModelo.get(chave).push(p);
            });
            let grupos = [];
            porModelo.forEach(produtos => {
                const temVariantes = produtos.length > 1 &&
                    produtos.some(p => (p.tamanho || '').trim() || (p.cor || '').trim());
                if (temVariantes) {
                    grupos.push({ modelo: produtos[0].modelo || produtos[0].nome || 'Produto', produtos });
                } else {
                    produtos.forEach(p => grupos.push({
                        modelo: p.modelo || p.nome || 'Produto',
                        produtos: [p]
                    }));
                }
            });
            if (ordem === 'menor-preco') grupos.sort((a, b) =>
                Math.min.apply(null, a.produtos.map(precoVigente)) - Math.min.apply(null, b.produtos.map(precoVigente)));
            else if (ordem === 'maior-preco') grupos.sort((a, b) =>
                Math.max.apply(null, b.produtos.map(precoVigente)) - Math.max.apply(null, a.produtos.map(precoVigente)));

            document.getElementById('resultado-count').textContent = `Exibindo ${grupos.length} produtos`;
            const grid = document.getElementById('product-grid');
            
            if(grupos.length === 0) {
                grid.innerHTML = '<p style="grid-column: 1/-1; text-align:center; padding: 40px; color:#888;">Nenhum produto encontrado.</p>';
                return;
            }

            const escaparHtml = valor => String(valor == null ? '' : valor).replace(/[&<>"']/g, caractere => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            })[caractere]);
            const ordenarTamanhos = valores => {
                const ordemTamanhos = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'EG', 'U', 'ÚNICO'];
                return valores.sort((a, b) => {
                    const nomeA = a.nome || 'Único';
                    const nomeB = b.nome || 'Único';
                    const ia = ordemTamanhos.indexOf(nomeA.toLocaleUpperCase());
                    const ib = ordemTamanhos.indexOf(nomeB.toLocaleUpperCase());
                    if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
                    return nomeA.localeCompare(nomeB, 'pt-BR', { numeric: true, sensitivity: 'base' });
                });
            };
            const agruparVariantesPorCor = produtos => {
                const cores = [];
                produtos.forEach(p => {
                    const nomeCor = (p.cor || '').trim();
                    const chaveCor = nomeCor.toLocaleLowerCase();
                    let cor = cores.find(item => item.chave === chaveCor);
                    if (!cor) {
                        cor = { chave: chaveCor, nome: nomeCor, produtos: [] };
                        cores.push(cor);
                    }
                    cor.produtos.push(p);
                });
                return cores;
            };
            const obterTamanhosPorCor = cor => {
                const tamanhos = [];
                cor.produtos.forEach(p => {
                    const tamanho = (p.tamanho || '').trim();
                    const chave = tamanho.toLocaleLowerCase();
                    let item = tamanhos.find(opcao => opcao.chave === chave);
                    if (!item) {
                        item = { chave, nome: tamanho, produto: p };
                        tamanhos.push(item);
                    } else if (Number(p.estoque) > Number(item.produto.estoque)) {
                        item.produto = p;
                    }
                });
                return ordenarTamanhos(tamanhos);
            };
            const modelosRenderizados = grupos.map((grupo, indice) => {
                const produtos = grupo.produtos;
                const varianteInicial = produtos.find(p => Number(p.estoque) > 0) || produtos[0];
                const temOpcoes = produtos.some(p => (p.tamanho || '').trim() || (p.cor || '').trim());
                const cores = agruparVariantesPorCor(produtos);
                const indiceCorInicial = Math.max(0, cores.findIndex(cor => cor.produtos.some(p => String(p.id) === String(varianteInicial.id))));
                const tamanhosIniciais = obterTamanhosPorCor(cores[indiceCorInicial]);
                const selecionadoInicial = tamanhosIniciais.find(item => String(item.produto.id) === String(varianteInicial.id))
                    || tamanhosIniciais.find(item => Number(item.produto.estoque) > 0)
                    || tamanhosIniciais[0];
                const produtoInicial = selecionadoInicial ? selecionadoInicial.produto : varianteInicial;
                const preco = precoVigente(produtoInicial).toFixed(2).replace('.', ',');
                const promo = emPromocao(produtoInicial);
                const optionsCores = cores.map((cor, i) => {
                    const esgotada = cor.produtos.every(p => Number(p.estoque) <= 0);
                    const rotulo = cor.nome || 'Padrão';
                    return `<option value="${i}" ${i === indiceCorInicial ? 'selected' : ''}>${escaparHtml(rotulo)}${esgotada ? ' (Esgotada)' : ''}</option>`;
                }).join('');
                const optionsTamanhos = tamanhosIniciais.map(item => {
                    const rotulo = item.nome || 'Único';
                    const esgotado = Number(item.produto.estoque) <= 0;
                    return `<option value="${escaparHtml(item.produto.id)}" ${String(item.produto.id) === String(produtoInicial.id) ? 'selected' : ''} ${esgotado ? 'disabled' : ''}>${escaparHtml(rotulo)}${esgotado ? ' (Esgotado)' : ''}</option>`;
                }).join('');
                const identificadorImagem = escaparHtml(produtoInicial.id);
                return `
                    <div class="product-card" data-product-group="${indice}">
                        <span class="badge-out" style="${Number(produtoInicial.estoque) > 0 ? 'display:none;' : ''}">ESGOTADO</span>
                        <span class="badge-promo" style="${promo ? '' : 'display:none;'}">PROMOÇÃO</span>
                        <div class="product-img-wrapper" data-product-id="${identificadorImagem}">
                            <img src="${FOTO_PRODUTO_PLACEHOLDER}" data-product-image-id="${identificadorImagem}" alt="${escaparHtml(grupo.modelo)}" class="product-img" loading="lazy">
                        </div>
                        <div class="product-info">
                            <div>
                                <p class="variant-sku" style="font-size:0.75rem; color:#999; margin-bottom:4px;">SKU: ${escaparHtml(produtoInicial.sku || '-')}</p>
                                <h4 style="font-size:0.95rem; margin-bottom:10px;">${escaparHtml(grupo.modelo)}</h4>
                                ${temOpcoes ? `
                                    <div class="variant-selectors">
                                        <div>
                                            <label>Cor / Paleta</label>
                                            <select class="variant-color">${optionsCores}</select>
                                        </div>
                                        <div>
                                            <label>Tamanho</label>
                                            <select class="variant-size">${optionsTamanhos}</select>
                                        </div>
                                    </div>
                                ` : ''}
                            </div>
                            <div>
                                <p class="variant-price-original" style="font-size:0.8rem; color:#999; text-decoration:line-through; ${promo ? '' : 'display:none;'}">R$ ${Number(produtoInicial.preco || 0).toFixed(2).replace('.', ',')}</p>
                                <p class="variant-price" style="font-weight:700; color:var(--brand-burgundy); font-size:1.3rem; margin-bottom:4px;">R$ ${preco}</p>
                                <p class="variant-promo-date" style="font-size:0.72rem; color:var(--brand-text-brown); font-weight:600; margin-bottom:4px; ${promo ? '' : 'display:none;'}">Promoção até ${formatarDataBR(produtoInicial.promocao_fim)}</p>
                                <p class="variant-stock" style="font-size:0.78rem; color:#666;">Estoque: ${Number(produtoInicial.estoque) || 0} un</p>
                                <button class="btn-add-cart" data-product-id="${identificadorImagem}" ${Number(produtoInicial.estoque) <= 0 ? 'disabled style="background:#6C757D;"' : ''}><i class="fa-solid fa-cart-plus"></i> ${Number(produtoInicial.estoque) > 0 ? 'Adicionar ao Carrinho' : 'Esgotado'}</button>
                            </div>
                        </div>
                    </div>
                `;
            });
            grid.innerHTML = modelosRenderizados.join('');
            grid.querySelectorAll('.product-card').forEach(card => {
                const indice = Number(card.dataset.productGroup);
                const grupo = grupos[indice];
                const corSelect = card.querySelector('.variant-color');
                const tamanhoSelect = card.querySelector('.variant-size');
                const cores = agruparVariantesPorCor(grupo.produtos);
                const atualizarProdutoSelecionado = produto => {
                    if (!produto) return;
                    const esgotado = Number(produto.estoque) <= 0;
                    const promocao = emPromocao(produto);
                    card.dataset.selectedProductId = produto.id;
                    card.querySelector('.variant-sku').textContent = `SKU: ${produto.sku || '-'}`;
                    card.querySelector('.variant-price').textContent = `R$ ${precoVigente(produto).toFixed(2).replace('.', ',')}`;
                    const precoOriginal = card.querySelector('.variant-price-original');
                    precoOriginal.textContent = `R$ ${Number(produto.preco || 0).toFixed(2).replace('.', ',')}`;
                    precoOriginal.style.display = promocao ? '' : 'none';
                    const promoData = card.querySelector('.variant-promo-date');
                    promoData.textContent = `Promoção até ${formatarDataBR(produto.promocao_fim)}`;
                    promoData.style.display = promocao ? '' : 'none';
                    card.querySelector('.variant-stock').textContent = `Estoque: ${Number(produto.estoque) || 0} un`;
                    card.querySelector('.badge-out').style.display = esgotado ? '' : 'none';
                    card.querySelector('.badge-promo').style.display = promocao ? '' : 'none';
                    const botao = card.querySelector('.btn-add-cart');
                    botao.dataset.productId = produto.id;
                    botao.disabled = esgotado;
                    botao.style.background = esgotado ? '#6C757D' : '';
                    botao.innerHTML = `<i class="fa-solid fa-cart-plus"></i> ${esgotado ? 'Esgotado' : 'Adicionar ao Carrinho'}`;
                    const wrapper = card.querySelector('.product-img-wrapper');
                    const imagem = card.querySelector('.product-img');
                    wrapper.dataset.productId = produto.id;
                    imagem.alt = `${grupo.modelo}${produto.tamanho ? ` - ${produto.tamanho}` : ''}${produto.cor ? ` - ${produto.cor}` : ''}`;
                    imagem.dataset.productImageId = produto.id;
                    imagem.src = produto._capaCarregada ? (produto.imagem_url || FOTO_PRODUTO_PLACEHOLDER) : FOTO_PRODUTO_PLACEHOLDER;
                    carregarFotosVisiveisVitrine();
                };
                if (corSelect && tamanhoSelect) {
                    const preencherTamanhos = () => {
                        const cor = cores[Number(corSelect.value)];
                        const itens = obterTamanhosPorCor(cor);
                        const disponivel = itens.find(item => Number(item.produto.estoque) > 0) || itens[0];
                        tamanhoSelect.innerHTML = itens.map(item => {
                            const label = item.nome || 'Único';
                            const fora = Number(item.produto.estoque) <= 0;
                            return `<option value="${escaparHtml(item.produto.id)}" ${String(item.produto.id) === String(disponivel.produto.id) ? 'selected' : ''} ${fora ? 'disabled' : ''}>${escaparHtml(label)}${fora ? ' (Esgotado)' : ''}</option>`;
                        }).join('');
                        atualizarProdutoSelecionado(disponivel.produto);
                    };
                    corSelect.addEventListener('change', preencherTamanhos);
                    tamanhoSelect.addEventListener('change', () => {
                        const produto = todosProdutos.find(p => String(p.id) === String(tamanhoSelect.value));
                        atualizarProdutoSelecionado(produto);
                    });
                }
                card.querySelector('.product-img-wrapper').addEventListener('click', event =>
                    abrirGaleriaProduto(event.currentTarget.dataset.productId));
                card.querySelector('.btn-add-cart').addEventListener('click', event =>
                    adicionarAoCarrinho(event.currentTarget.dataset.productId));
            });
            carregarFotosVisiveisVitrine();
        }

        function trocarFotoCard(id, passo) {
            const p = todosProdutos.find(item => String(item.id) === String(id));
            if (!p) return;
            const fotos = obterFotosProduto(p);
            if (fotos.length <= 1) return;

            const atual = indiceFotoCard[p.id] || 0;
            const proximo = (atual + passo + fotos.length) % fotos.length;
            indiceFotoCard[p.id] = proximo;

            const imgEl = document.getElementById(`img-card-${p.id}`);
            if (imgEl) imgEl.src = fotos[proximo];

            const dotsWrap = document.getElementById(`dots-card-${p.id}`);
            if (dotsWrap) {
                dotsWrap.querySelectorAll('.card-gallery-dot').forEach((d, idx) => {
                    d.classList.toggle('active', idx === proximo);
                });
            }
        }

        async function abrirGaleriaProduto(id) {
            const p = todosProdutos.find(item => String(item.id) === String(id));
            if (!p) return;

            try {
                await carregarGaleriaProduto(p);
            } catch (err) {
                console.error('Erro ao carregar galeria do produto:', err);
                alert('Não foi possível carregar as fotos deste produto. Tente novamente.');
                return;
            }

            galeriaModalFotos = obterFotosProduto(p);
            galeriaModalIdx = indiceFotoCard[p.id] || 0;
            if (galeriaModalIdx >= galeriaModalFotos.length) galeriaModalIdx = 0;
            const capa = document.getElementById(`img-card-${p.id}`);
            if (capa) capa.src = galeriaModalFotos[0];

            document.getElementById('galeria-produto-titulo').textContent = p.nome || 'Produto';
            const temMultiplas = galeriaModalFotos.length > 1;
            document.getElementById('galeria-btn-prev').style.display = temMultiplas ? 'flex' : 'none';
            document.getElementById('galeria-btn-next').style.display = temMultiplas ? 'flex' : 'none';

            const thumbsEl = document.getElementById('galeria-produto-thumbs');
            thumbsEl.innerHTML = temMultiplas
                ? galeriaModalFotos.map((url, idx) => `<img src="${url}" class="lightbox-thumb ${idx === galeriaModalIdx ? 'active' : ''}" onclick="selecionarFotoModalGaleria(${idx})">`).join('')
                : '';

            const semEstoque = (p.estoque || 0) <= 0;
            const precoStr = precoVigente(p).toFixed(2).replace('.', ',');
            document.getElementById('galeria-produto-acao').innerHTML = semEstoque
                ? `<button class="btn-add-cart" style="background:#6C757D; margin-top:0;" disabled>Produto Esgotado</button>`
                : `<button class="btn-add-cart" style="margin-top:0;" onclick="fecharGaleriaProduto(); adicionarAoCarrinho('${p.id}')"><i class="fa-solid fa-cart-plus"></i> Adicionar ao Carrinho — R$ ${precoStr}</button>`;

            atualizarVisorModalGaleria();
            document.getElementById('modal-galeria-produto').classList.add('active');
        }

        function selecionarFotoModalGaleria(idx) {
            galeriaModalIdx = idx;
            atualizarVisorModalGaleria();
        }

        function navegarModalGaleria(passo) {
            if (galeriaModalFotos.length <= 1) return;
            galeriaModalIdx = (galeriaModalIdx + passo + galeriaModalFotos.length) % galeriaModalFotos.length;
            atualizarVisorModalGaleria();
        }

        function atualizarVisorModalGaleria() {
            document.getElementById('galeria-produto-principal').src = galeriaModalFotos[galeriaModalIdx];
            document.querySelectorAll('#galeria-produto-thumbs .lightbox-thumb').forEach((t, idx) => {
                t.classList.toggle('active', idx === galeriaModalIdx);
            });
        }

        function fecharGaleriaProduto() {
            document.getElementById('modal-galeria-produto').classList.remove('active');
        }

        function adicionarAoCarrinho(id) {
            let produto = todosProdutos.find(p => p.id == id);
            if(!produto) return;

            let itemExistente = carrinho.find(i => i.id == id);
            if(itemExistente) {
                if(itemExistente.qtd < produto.estoque) {
                    itemExistente.qtd++;
                } else {
                    alert('Quantidade máxima disponível em estoque atingida.');
                    return;
                }
            } else {
                carrinho.push({ id: produto.id, nome: produto.nome, preco: precoVigente(produto), qtd: 1 });
            }

            atualizarContadorCarrinho();
            abrirCarrinho();
        }

        function atualizarContadorCarrinho() {
            let totalQtd = carrinho.reduce((acc, item) => acc + item.qtd, 0);
            document.getElementById('cart-counter').textContent = totalQtd;
        }

        function abrirCarrinho() {
            let listaEl = document.getElementById('carrinho-itens-lista');
            if(carrinho.length === 0) {
                listaEl.innerHTML = '<p style="text-align:center; color:#888; padding:20px;">O seu carrinho está vazio.</p>';
                document.getElementById('carrinho-total-geral').textContent = 'R$ 0,00';
                document.getElementById('modal-carrinho').classList.add('active');
                return;
            }

            let totalGeral = 0;
            listaEl.innerHTML = carrinho.map(item => {
                let subtotal = item.preco * item.qtd;
                totalGeral += subtotal;
                return `
                    <div class="cart-item-row">
                        <div>
                            <strong>${item.nome}</strong><br>
                            <span style="font-size:0.8rem; color:#666;">R$ ${item.preco.toFixed(2).replace('.',',')} un</span>
                        </div>
                        <div style="display:flex; align-items:center; gap:10px;">
                            <span>Qtd: <strong>${item.qtd}</strong></span>
                            <span style="font-weight:bold; color:var(--brand-burgundy);">R$ ${subtotal.toFixed(2).replace('.',',')}</span>
                            <button onclick="removerItemCarrinho('${item.id}')" style="background:none; border:none; color:red; cursor:pointer;"><i class="fa-solid fa-trash"></i></button>
                        </div>
                    </div>
                `;
            }).join('');

            document.getElementById('carrinho-total-geral').textContent = `R$ ${totalGeral.toFixed(2).replace('.',',')}`;
            document.getElementById('modal-carrinho').classList.add('active');
        }

        function fecharCarrinho() {
            document.getElementById('modal-carrinho').classList.remove('active');
        }

        function removerItemCarrinho(id) {
            carrinho = carrinho.filter(i => i.id != id);
            atualizarContadorCarrinho();
            abrirCarrinho();
        }

        let fretesCheckout = [];
        let freteCheckoutSelecionado = null;
        const formatarMoeda = valor => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);

        async function mensagemErroFuncao(data, error) {
            if(data && data.error) return data.error;
            if(error && error.context && typeof error.context.clone === 'function') {
                try {
                    const resposta = await error.context.clone().json();
                    if(resposta && resposta.error) return resposta.error;
                } catch(parseError) {
                    console.warn('Não foi possível interpretar o erro retornado pela função:', parseError);
                }
            }
            return error && error.message ? error.message : 'Erro inesperado na integração.';
        }

        function iniciarCheckoutMercadoPago() {
            if(carrinho.length === 0) {
                alert('O seu carrinho está vazio.');
                return;
            }
            fretesCheckout = [];
            freteCheckoutSelecionado = null;
            document.getElementById('form-checkout').reset();
            document.getElementById('checkout-opcoes-frete').innerHTML = '';
            const subtotal = carrinho.reduce((acc, item) => acc + item.preco * item.qtd, 0);
            document.getElementById('checkout-resumo').textContent = `Subtotal: ${formatarMoeda(subtotal)}`;
            document.getElementById('checkout-total').textContent = `Total: ${formatarMoeda(subtotal)}`;
            fecharCarrinho();
            document.getElementById('modal-checkout').classList.add('active');
        }

        function fecharCheckout() {
            document.getElementById('modal-checkout').classList.remove('active');
        }

        function atualizarTotalCheckout() {
            const subtotal = carrinho.reduce((acc, item) => acc + item.preco * item.qtd, 0);
            const frete = freteCheckoutSelecionado ? Number(freteCheckoutSelecionado.price) : 0;
            document.getElementById('checkout-resumo').textContent = `Subtotal: ${formatarMoeda(subtotal)}${freteCheckoutSelecionado ? ` + frete: ${formatarMoeda(frete)}` : ''}`;
            document.getElementById('checkout-total').textContent = `Total: ${formatarMoeda(subtotal + frete)}`;
        }

        function invalidarFreteCheckout() {
            if(fretesCheckout.length === 0) return;
            fretesCheckout = [];
            freteCheckoutSelecionado = null;
            document.getElementById('checkout-opcoes-frete').textContent = 'O CEP foi alterado. Calcule o frete novamente.';
            atualizarTotalCheckout();
        }

        async function calcularFreteCheckout() {
            const cep = document.getElementById('checkout-cep').value.replace(/\D/g, '');
            const lista = document.getElementById('checkout-opcoes-frete');
            const botao = document.getElementById('checkout-calcular-frete');
            if(cep.length !== 8) {
                alert('Informe um CEP válido com 8 dígitos.');
                return;
            }

            botao.disabled = true;
            botao.textContent = 'Consultando fretes...';
            lista.textContent = '';
            fretesCheckout = [];
            freteCheckoutSelecionado = null;
            atualizarTotalCheckout();
            try {
                const { data, error } = await _supabase.functions.invoke('quote-shipping', {
                    body: {
                        postal_code: cep,
                        items: carrinho.map(item => ({ id: item.id, quantity: item.qtd }))
                    }
                });
                if(error) throw new Error(await mensagemErroFuncao(data, error));
                if(data && data.error) throw new Error(data.error);
                if(document.getElementById('checkout-cep').value.replace(/\D/g, '') !== cep) {
                    lista.textContent = 'O CEP foi alterado. Calcule o frete novamente.';
                    return;
                }
                fretesCheckout = data && Array.isArray(data.rates) ? data.rates : [];
                if(fretesCheckout.length === 0) {
                    lista.textContent = 'Nenhum serviço de entrega disponível para este CEP.';
                    return;
                }

                fretesCheckout.forEach((frete, indice) => {
                    const label = document.createElement('label');
                    label.className = 'shipping-rate';
                    const input = document.createElement('input');
                    input.type = 'radio';
                    input.name = 'checkout-frete';
                    input.value = String(frete.service_id);
                    input.required = true;
                    input.addEventListener('change', () => {
                        freteCheckoutSelecionado = fretesCheckout[indice];
                        atualizarTotalCheckout();
                    });
                    const details = document.createElement('span');
                    const prazo = Number(frete.delivery_days) > 0 ? ` · até ${Number(frete.delivery_days)} dias úteis` : '';
                    details.textContent = `${frete.company_name} — ${frete.service_name}: ${formatarMoeda(Number(frete.price))}${prazo}`;
                    label.append(input, details);
                    lista.appendChild(label);
                });
            } catch(error) {
                console.error('Erro ao calcular frete:', error);
                lista.textContent = error.message || 'Não foi possível calcular o frete. Tente novamente.';
            } finally {
                botao.disabled = false;
                botao.textContent = 'Calcular opções de frete';
            }
        }

        async function finalizarCompraMercadoPago(event) {
            event.preventDefault();
            const form = document.getElementById('form-checkout');
            if(!form.reportValidity()) return;
            if(!freteCheckoutSelecionado) {
                alert('Calcule e selecione uma opção de frete antes de continuar.');
                return;
            }

            const botao = document.getElementById('checkout-pagar');
            botao.disabled = true;
            botao.textContent = 'Preparando pagamento...';
            const customer = {
                name: document.getElementById('checkout-nome').value.trim(),
                email: document.getElementById('checkout-email').value.trim(),
                phone: document.getElementById('checkout-telefone').value,
                document: document.getElementById('checkout-cpf').value,
                postal_code: document.getElementById('checkout-cep').value,
                address: document.getElementById('checkout-endereco').value.trim(),
                number: document.getElementById('checkout-numero').value.trim(),
                complement: document.getElementById('checkout-complemento').value.trim(),
                district: document.getElementById('checkout-bairro').value.trim(),
                city: document.getElementById('checkout-cidade').value.trim(),
                state: document.getElementById('checkout-estado').value.trim()
            };

            try {
                const { data, error } = await _supabase.functions.invoke('create-payment', {
                    body: {
                        items: carrinho.map(item => ({ id: item.id, quantity: item.qtd })),
                        item_subtotal: carrinho.reduce((acc, item) => acc + item.preco * item.qtd, 0),
                        customer,
                        shipping_service_id: freteCheckoutSelecionado.service_id,
                        shipping_price: freteCheckoutSelecionado.price
                    }
                });
                if(error) throw new Error(await mensagemErroFuncao(data, error));
                if(data && data.error) throw new Error(data.error);
                if(!data || !data.checkout_url) throw new Error('O Mercado Pago não retornou o link de pagamento.');
                window.location.assign(data.checkout_url);
            } catch(error) {
                console.error('Erro ao iniciar pagamento:', error);
                alert(error.message || 'Não foi possível iniciar o pagamento. Tente novamente.');
                botao.disabled = false;
                botao.textContent = 'Ir para o Mercado Pago';
            }
        }

        async function finalizarCompraWhatsApp() {
            if(carrinho.length === 0) return;

            let totalGeral = carrinho.reduce((acc, item) => acc + (item.preco * item.qtd), 0);

            try {
                const { error } = await _supabase.from('outlet_vendas').insert([{
                    cliente_nome: 'Cliente Web (WhatsApp)',
                    itens: JSON.stringify(carrinho),
                    total: totalGeral,
                    status: 'Pendente de Validação',
                    forma_pagamento: 'A definir'
                }]);

                if (error) throw error;

                let mensagem = `*NOVO PEDIDO - ESPAÇO OUTLET CATÓLICO*\n\nOlá, gostaria de finalizar o seguinte pedido:\n\n`;
                carrinho.forEach(item => {
                    mensagem += `▪ ${item.qtd}x ${item.nome} - R$ ${(item.preco * item.qtd).toFixed(2).replace('.',',')}\n`;
                });
                mensagem += `\n*Total Geral: R$ ${totalGeral.toFixed(2).replace('.',',')}*`;

                carrinho = [];
                atualizarContadorCarrinho();
                fecharCarrinho();

                window.open(`https://api.whatsapp.com/send?phone=5531972478571&text=${encodeURIComponent(mensagem)}`, '_blank');

            } catch (err) {
                console.error("Erro ao registrar pedido:", err.message);
                alert("Houve um erro ao registrar sua compra. Verifique se executou o script SQL da tabela outlet_vendas no Supabase.");
            }
        }
    </script>
</body>
</html>
