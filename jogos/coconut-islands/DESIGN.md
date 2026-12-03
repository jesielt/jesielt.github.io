# Coconut Islands — documento de projeto

## Visão geral
Jogo 3D lowpoly de exploração no navegador, com three.js. Sem missões, NPCs humanos ou inimigos. O núcleo é navegar por um mar caribenho, descobrir ilhas e deixar marca nelas.

- Primeira pessoa (por enquanto).
- Mundo infinito, gerado conforme o jogador se move (mesmo princípio do Namek).
- Bilíngue (pt/en), escolhido na tela inicial. Código em inglês.
- Celular: tela de toque mostra apenas "em implementação" / "in development". A adaptação vem quando o jogo estiver mais avançado.

## Tela inicial
- Escolha de idioma.
- Seed aleatória a cada novo jogo, exibida numa caixa discreta. O jogador pode editá-la ou colar a própria.

## Mar
- Azul caribenho: turquesa claro no raso, perto das ilhas, e azul profundo longe delas.
- Do Namek vêm só a espuma/esguicho do jet ski (`namek/js/espirro.js`) e o som da espuma (`ESPUMA` em `namek/js/som.js`). O som de vento de voo fica de fora.
- Som próprio: brisa leve quando o jogador está parado em terra.

## Fundo do mar e mergulho
- Base do fundo do mar do Namek (`fundoDoMar` em `namek/js/agua.js`, relevo em `namek/js/ilhas.js`), com mais plantas marinhas e cores caribenhas: areia clara no raso, tons mais fundos longe da costa.
- Mergulho: fora do jet ski, segurar Shift (mesma tecla do dash do jet ski).
- Sem empuxo: parado debaixo d'água, o nadador fica na mesma profundidade. Espaço sobe; sem ar, sobe sozinho.
- Do Namek (`namek/js/mergulho.js`): barra de ar, bolhas e efeitos de estar submerso, com tons azuis em vez de verdes.

## Tempo, sono e vida
- Ciclo de dia e noite. A contagem de dias começa no Dia 1.
- Sol visível no céu. Olhar para o sol por mais de 2 s ofusca a vista por alguns instantes.
- Depois do pôr do sol, um aviso diz que dá para dormir na barraca para recuperar vida.
- Dormir na barraca passa a noite e avança um dia.

## Jet ski
- Pilotado em primeira pessoa.
- Câmera presa à frente do jet ski: câmera e jet ski inclinam e viram juntos, sem a inclinação exagerada da câmera do voo do Namek.
- Shift: dash.
- Ao chegar a uma praia, para na areia e o jogador desce automaticamente.
- Ao embarcar de novo, o jet ski já está virado para o mar. Não há mecânica de encalhe.
- Só para em praia. Contra falésia, colide e não deixa descer.

## Ilhas
- Bem maiores que as do Namek: a exploração a pé precisa durar. Tamanhos, formatos e espaçamento próprios, sem reaproveitar os valores do Namek.
- Formas, relevo e vegetação derivados da seed, com coerência de arquipélago caribenho.
- Orla dividida em três tipos, em trechos alternados:
  - **Praia:** trecho só de areia, com largura mínima de 2 m (variável). Único lugar onde se desembarca. Sem limite de tamanho.
  - **Paredão (falésia):** borda de pedra, de 0,5 m a ~20 m. Não dá para parar. Espuma com volume e som de onda quando o mar bate.
  - **Arbusto:** barranco de terra com arbustos. Não dá para parar.
  - Um trecho contínuo de paredão ou de arbusto não passa de 30% do contorno da ilha, para não formar paredões infinitos.
- Toda ilha tem pelo menos uma praia (exceto as mini ilhas).
- Nenhuma ilha é plana: toda ilha tem pelo menos um morro.
- Algumas ilhas têm montanha, e uma ilha pode ter mais de uma (cada montanha a mais é mais rara). O jogador anda por elas e sobe.
- Falésias de 0,5 m a paredões de ~20 m (as baixas são as mais comuns), com pedras e vincos que descem até debaixo do mar.
- Mini ilhas (~10%): pequenas, só de pedra, sem praia; por enquanto não dá para desembarcar nelas.
- Ilhas gigantes (~10 vezes uma ilha comum): terreno próprio, com baías, penínsulas, cordilheiras em que as montanhas se somam, montanhas isoladas e muitos morros. Sempre há uma logo à frente do início.
- Pedra em tons terracota, harmônicos entre si: o jogo não precisa ser realista.

## Vegetação
- Desenho próprio, sem reaproveitar as árvores do Namek.
- **Coqueiro:** tronco curvo e anelado, feito de segmentos; copa de folhas pinadas e arqueadas; cacho de cocos sob a copa. Perto da praia, tende a inclinar para o mar.
- **Palmeira:** tronco mais reto e liso, copa mais aberta.
- Fases de crescimento, sorteadas pela seed:
  - muda/bebê: ~2 m;
  - jovem: ~4–6 m;
  - adulto: ~8–12 m.
- Altura, inclinação, curvatura e número de folhas variam por indivíduo.

## Cocos no chão
- Alguns cocos soltos pela ilha, sobretudo sob coqueiros.
- Forma oval, não esférica.
- Rolam ao serem tocados e podem ser chutados (física das esferas do Namek, `namek/js/esferas.js`, adaptada ao formato oval).
- Som surdo e abafado, em vez do som de vidro das esferas.

## Bandeira
- Fincada em qualquer ponto de terra firme da ilha, mini ilhas incluídas.
- O aviso para fincar aparece uma vez por ilha, por ~4 s.
- Ao fincar: abre a caixa de nome; depois a câmera gira em volta da ilha com "Ilha [nome]" / "[name] Island" no topo da tela (letras entram pulando e ondulam, com brilhos piscando em volta). Esc encerra o giro mais cedo (só o nome, se ele já tiver "Ilha"/"Island").
- Caixa de nome: "Nomeie sua ilha: [____]" / "Name your island: [____]". Sem palavra fixa ("Ilha"/"Island") no nome salvo. O campo aceita no máximo 20 caracteres.
- Perto da bandeira aparece "R Renomear esta ilha?"; R reabre a caixa com o nome atual, sem o giro. Esc cancela.
- O nome passa a ser o nome oficial da ilha.
- Alguns nomes não são permitidos: a ilha recebe "Coconut" no lugar. Nas notas do caderno, a mesma regra troca a palavra por "Coconut" ao dar espaço ou sair da caixa.
- Mastro com bola no topo e corda (adriça) presa ao pano por dois fios.
- Desenho da bandeira no editor (K ou ícone ao lado do caderno): grade de 16 × 8 quadrados grandes (mesma proporção 2:1 do pano, para as diagonais descerem 2 quadrados por linha), paleta de 16 cores, padrões básicos (metade, quadrante, faixas, cruz, diagonal, X, triângulo, círculo, borda, xadrez) pintados na cor escolhida, e botão de limpar (deixa tudo branco).
- 5 espaços de bandeira, em abas à esquerda do editor. A aba com ★ é a bandeira em uso, a que vai nas próximas ilhas; "Usar esta bandeira" muda a aba em uso. O primeiro espaço começa com uma bandeira sorteada pelo seed (um dos padrões, em vermelho ou azul, sobre fundo branco) e os outros em branco.
- Alguns desenhos não são permitidos. No Pronto, o espaço com um deles volta à bandeira sorteada pela seed e aparece "Esse desenho não é permitido". Vale também para o save e para as bandeiras fincadas.
- Opção "Pôr a bandeira em uso também nas já fincadas": marcada, troca todas; desmarcada, só as próximas.

## Barraca
- Barraca moderna de domo de 4 lados (base quadrada, corpo laranja, sobreteto amarelo, varetas em X, piso cinza tipo banheira, porta em arco com abas enroladas, estacas e cordas nos cantos). Montar e desmontar com C.
- Fogueira acesa ao lado ao montar; apaga ao desmontar e some quando o jogador se afasta.
- Função: dormir e passar a noite (Z a uns 3 m da barraca, à noite).

## Mapa e minimapa
- Ilha avistada aparece como "?". Depois da bandeira, aparece com o nome dado.
- Minimapa na tela, e mapa completo ao abrir.
- No mapa, clicar no nome abre a entrada da ilha no caderno.

## Caderno de explorador
- Escrito pelo jogador. O jogo só cria a entrada ao fincar a bandeira:
  "Dia N — Descobriu a ilha [nome]" e, embaixo, "Notas: ..." (N = dia contado no jogo)
- Em inglês: "Day N — Discovered the island [name]" / "Notes: ..."
- Visual de caderno aberto, de tamanho fixo: capa de couro, páginas amarelas pautadas; as entradas correm pelas páginas e setas viram a página. Ícone no canto com "!" quando há entrada sem notas; a caixa vazia fica em destaque.
- O jogador clica na entrada e escreve, até 500 caracteres.
- O texto do cabeçalho segue o idioma atual. O nome e as notas ficam como foram escritos.

## Álbum de fauna
- Abas sobre a página direita do caderno: "Ilhas" (entradas) e "Fauna".
- Álbum de figurinhas: 50 quadros (Terra 16, Mar 18, Ar 16). Desconhecido: "?" e "Desconhecido". Ao chegar perto de um bicho, o quadro mostra a figura e o nome, e aparece "Nova figurinha: [nome]".
- As figuras são desenhadas pelo jogo a partir dos próprios modelos 3D.
- Hoje: Terra — caranguejo vermelho; Mar — sardinha, cirurgião-amarelo, garoupa, tubarão; Ar — puffin, ave migrante.


- localStorage: seed, dia e hora, vida, ilhas avistadas e nomeadas, posição e desenho das bandeiras, os 5 desenhos e o em uso, entradas do caderno, figurinhas de fauna descobertas, barraca, jet ski, idioma.

## Ordem de implementação (um passo por vez)
1. Mar caribenho + jet ski em primeira pessoa + espuma e som (do Namek).
2. Ilhas por seed em mundo infinito: formato, relevo, praia e falésia.
3. Coqueiros e palmeiras procedurais.
4. Desembarque automático na praia, andar a pé, subir montanha, reembarcar.
5. Brisa em terra + cocos que rolam.
6. Fundo do mar + nado + mergulho (ar, bolhas).
7. Ciclo de dia e noite + sol que ofusca.
8. Bandeira na praia + giro de câmera + nome da ilha.
9. Minimapa e mapa ("?" e nomes).
10. Caderno.
11. Barraca + sono + vida + desmaio.
12. Tela inicial (idioma, seed) + save.

## Regras de tempo e vida
- Dia de ~20 min reais; noite mais curta que o dia.
- Barraca: armada em qualquer parte da ilha.
- Vida a zero: morte. Novo jogo a partir do Dia 1.
- Recuperação: água de coco +5% cada; noite dormida +10%.
- Beber: com o cursor sobre um coco, aparece "Beba" e o botão do mouse correspondente.
- Nado: fora do jet ski em mar aberto, o jogador nada na superfície; o jet ski fica parado e o reembarque usa a tecla de interação.
- Noite no mar: farol no jet ski, lua e estrelas.

## Ajuda
- Botão fixo no canto: tecla F dentro de um círculo com "?" em cima. F abre a lista de todos os comandos.

## Fauna
- Catálogo fechado. A seed de cada ilha decide quais espécies vivem nela, quantas e se são mansas ou ariscas.
- **Caranguejo vermelho:** vive na faixa de areia; anda de lado, entra e sai do mar raso, às vezes se enterra. Foge de quem chega perto. Tem colisão: o coco bate e volta, e o caranguejo levanta as pinças e foge.
- **Puffin:** colônias com ninhos (tocas) no alto de paredões altos. Voa para longe quando o jogador chega perto e volta depois; de dia, sai para pescar: mergulha no mar, boia um pouco e volta ao ninho. Grunhido grave, parecido com pato.
- **Tubarão:** em água funda (8 m ou mais). Nada reto e faz curvas, às vezes segue cardumes; alterna trechos fundos com trechos rente à superfície, com a barbatana para fora. 40% nascem bravos: se quem nada chega a 5 m, o tubarão avança e morde (−20% de vida, tela vermelha por 2 s, aviso "Afaste-se do tubarão!"), a cada 2,5 s enquanto o nadador estiver no raio. Fora do raio, desiste; voltando, recomeça.
- **Aves migrantes:** bandos em V cruzando o céu bem alto. Um bando todo fim de tarde (16h30–17h50); em outras horas do dia, chance menor.

## Conquistas (a implementar)
Lista de lembrete; nada disso está no jogo ainda.
- **They don't like it:** quicar um coco num caranguejo.
- **It went too far:** chutar um coco que vai parar a mais de 100 m do jogador.

## Projetos futuros
- Home: ilha escolhida como casa, com casinha construída nela.
- Mais espécies no catálogo da fauna (gaivota, lagarto, tartaruga, golfinho).
- Fotos para o caderno.
- Bandeira fora da praia (topo de montanha etc.).
- Outros tipos de árvore.
- Cocos caindo dos coqueiros.
- Versão para celular.
- Terceira pessoa.
