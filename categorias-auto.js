// Categoria deduzida do TIPO do produto, usada só quando o cadastro está sem categoria no painel.
// A primeira regra que combina vence. Assim "Camisa Infantil" não puxa tudo que é infantil
// e "Quadro com moldura resinado" não entra em Imagens > Resina.
(function () {
    const INFANTIL = 'Produtos Infantil';
    const PULSEIRAS = 'Acessórios Religiosos > Pulseiras';
    const infantil = t => /\b(infantil|infantis|mirim|crianc\w*|menin[oa]s|bebe|berco|turma da monica|colorando|santo anjo|anj\w+ da guarda|anjinho)\b/.test(t);
    const seInfantil = (t, sub) => infantil(t) ? [`${INFANTIL} > ${sub}`] : [];

    function pulseira(t) {
        const generos = [
            ...(/\b(masculin[ao]|unissex)\b/.test(t) ? [`${PULSEIRAS} > Masculina`] : []),
            ...(/\b(feminin[ao]|unissex)\b/.test(t) ? [`${PULSEIRAS} > Feminina`] : [])
        ];
        return [...(generos.length ? generos : [PULSEIRAS]), ...(/^terco/.test(t) ? ['Terços e dezenas'] : []), ...seInfantil(t, 'Pulseiras, acessórios e bolsas')];
    }

    function crucifixo(t) {
        const usos = [
            ...(/\bmesa\b/.test(t) ? ['Crucifixos > De mesa'] : []),
            ...(/\bparede\b/.test(t) ? ['Crucifixos > De parede'] : []),
            ...(/\b(de|para) mao\b/.test(t) ? ['Crucifixos > De mão'] : [])
        ];
        return usos.length ? usos : ['Crucifixos'];
    }

    // O material vem do nome ou, se ele não disser, da descrição.
    function imagem(t, descricao) {
        const material = texto => /\bgesso\b/.test(texto) ? 'Gesso'
            : /\b(borracha|emborrachad[ao])\b/.test(texto) ? 'Borracha'
            : /\b3d\b/.test(texto) ? '3D'
            : /\b(resina|mr|linh[ao] euro|barroco|aureola)\b/.test(texto) ? 'Resina' : '';
        const tipo = material(t) || (/\b(mdf|plastico|metal|marmore)\b/.test(t) ? '' : material(descricao));
        return [tipo ? `Imagens > ${tipo}` : 'Imagens', ...(/\b(presepio|natividade)\b/.test(t) ? ['Natal e Presépios'] : []), ...seInfantil(t, 'Imagens')];
    }

    const REGRAS = [
        // Variações que vieram da loja antiga como cadastros soltos.
        [/^estampa:/, (t, d, sku) => [/^var-16698(508|509)/.test(sku) ? 'Chaveiros' : 'Capelas e Adornos']],
        [/^pingente:/, () => [PULSEIRAS]],

        [/^camisas?\b|^camiseta/, t => /\binfantil\b/.test(t) ? ['Camisas > Infantil', `${INFANTIL} > Camisas`]
            : /\bbaby ?look\b/.test(t) ? ['Camisas > Baby look'] : ['Camisas > Tradicional']],
        [/\bnaninha\b|\bbonec[ao]\b/, () => [`${INFANTIL} > Naninhas e bonecos`]],
        [/^chaveiro/, t => ['Chaveiros', ...seInfantil(t, 'Chaveiro')]],
        [/\b(para|de) carro\b|\bauto ?colante\b/, t => ['Acessórios para carro', ...(/\bdezena\b/.test(t) ? ['Terços e dezenas > Dezenas'] : [])]],
        [/^dezena\b.*\b(fecho|hematita)\b/, () => ['Terços e dezenas > Dezenas', 'Acessórios para carro']],
        [/^quadro\b/, () => ['Quadros']],
        [/^quebra ?cabeca|^jogo\b|^domino\b/, () => [`${INFANTIL} > Jogos`]],
        [/^luminaria|^abajur/, () => ['Luminárias']],
        [/^kit\b/, () => ['Velas e artigos de oração', 'Presentes e lembrancinhas > Kits para presentear']],
        [/^velas?\b|^porta agua benta|^teca\b|^incenso|^castical/, () => ['Velas e artigos de oração']],
        [/^lembranc/, t => [`Presentes e lembrancinhas > ${/batizado|batismo/.test(t) ? 'Batizado' : 'Lembranças Religiosas'}`]],
        [/^almofada|^porta (chave|biblia)/, () => ['Variedades']],

        [/^capel(a|inha)\b|^oratorio|^adorno|^mandala|^enfeite|^plaquinha|^escudo de mesa|^medalhao de porta|^escapulario de porta|^ostensorio|^redoma|^porta caneta/,
            t => ['Capelas e Adornos', ...(/\bpresepio\b/.test(t) ? ['Natal e Presépios'] : []), ...seInfantil(t, 'Adornos e mandalas')]],
        // Como na loja antiga, presépio de resina aparece também em Imagens > Resina.
        [/^(mini )?presepio|^familia baby/, t => ['Natal e Presépios', ...(/\b(acrilico|mdf|gesso)\b/.test(t) ? [] : ['Imagens > Resina'])]],

        // Novena de contas fica com os terços, como na loja antiga; novena de papel fica em Livros.
        [/^novena/, (t, d) => /\bcontas\b/.test(d) || /\b(mad|madeira|\d+mm)\b/.test(t) ? ['Terços e dezenas'] : ['Livros e Devocionais']],
        [/^pulseira|^terco (de )?(pulseira|pulso)/, pulseira],
        [/^anel\b/, t => ['Acessórios Religiosos > Anel', ...(/\bterco\b/.test(t) ? ['Terços e dezenas'] : [])]],
        [/^brinco/, () => ['Acessórios Religiosos > Brinco']],
        [/^colar\b|\bgargantilha\b/, t => ['Acessórios Religiosos > Colar', ...(/^terco/.test(t) ? ['Terços e dezenas'] : [])]],
        [/^(cordao|corrente)\b/, () => ['Acessórios Religiosos > Cordão']],
        [/^escapulario/, () => ['Acessórios Religiosos > Escapulário']],
        [/^folheado/, () => ['Acessórios Religiosos > Folheados']],
        [/^medalh|^boto[mn]|^broche|^pingente/, () => ['Medalhas e bótons']],
        [/^crucifixo|^cruz\b/, crucifixo],

        [/^dezena/, t => ['Terços e dezenas > Dezenas', ...seInfantil(t, 'Terços')]],
        [/^(mini )?terco|^rosario|^coroa\b/, t => ['Terços e dezenas > Tradicionais', ...seInfantil(t, 'Terços')]],

        [/\bbiblia\b/, t => ['Bíblias', ...seInfantil(t, 'Bíblia e livros')]],
        [/^(\d+ dias|ano liturgico|boa noite com|colorando|descomplicando|deus conosco|devocion|dia (a dia )?com|diario|historias biblicas|livro|meu livro|oracoes|pilulas|todinho)\b|^devocion/,
            t => ['Livros e Devocionais', ...seInfantil(t, 'Bíblia e livros')]],

        [/^(i?magem|nossa sr?a?\b|nossa senhora|n\.? ?sr?a|ns|sao|santos?|santa|sagrad[ao]|imaculado|jesus|maria|menino jesus|anjinho|anjo|carlo acutis|cosme|familia|aparecida)\b/, imagem]
    ];

    const limpar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/\s+/g, ' ').trim();

    window.deduzirCategorias = function (nome, sku, descricao) {
        const texto = limpar(nome);
        const codigo = limpar(sku);
        // Há cadastro com nome e SKU trocados; por isso o SKU é a segunda tentativa.
        for (const t of [texto, codigo]) {
            const regra = REGRAS.find(([padrao]) => padrao.test(t));
            if (regra) return regra[1](t, limpar(descricao), codigo);
        }
        return [];
    };
})();
