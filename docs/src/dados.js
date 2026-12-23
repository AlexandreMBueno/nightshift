// Regras, falas e eventos. O texto do jogo mora aqui.
export const REGRAS = [
  [1, 'Olhe nos olhos de cada cliente. Se forem pretos por inteiro, recuse.'],
  [1, 'Carro sem motorista não se abastece. Espere dentro da loja até ele ir.'],
  [1, 'Bateram nos fundos? Veja a câmera 4 antes de abrir. Sem ninguém, não abra.'],
  [2, 'Quem não aparece na câmera 1 não está aqui. Recuse.'],
  [2, 'Depois das 3h o telefone não é para você. Deixe tocar.'],
  [2, 'Às 3:33 o relógio para. Não saia do lugar até ele voltar.'],
  [3, 'Se alguém parar do outro lado da pista, olhe para ele até ir embora.'],
  [3, 'Recuse quem estiver no cartaz de desaparecido.'],
  [3, 'Com neblina, fique dentro.'],
  [4, 'Ninguém é atendido três vezes na mesma noite.'],
  [4, 'Dinheiro antigo não vale. O dono dele também não.'],
  [5, 'Não apague o letreiro. Nunca.'],
];
export const OSMAR = {
  1: 'Aqui é o Osmar, o dono. Leia o papel na parede atrás do balcão e siga o que está lá. Atenda, abasteça, passe um café. Às seis você vai embora. Nem todo mundo esquisito é problema, tá?',
  2: 'Osmar. Pus umas regras novas no papel. O rapaz de antes, o Davi, achava bobagem. Você viu a câmera 1? Acostume a olhar para ela.',
  3: 'É o Osmar. Se aparecer alguém parado do outro lado da pista, não chame. Só olhe. Ah, colei um cartaz aí. Decore a cara.',
  4: 'Osmar. Você está indo bem. Bem demais. O último que chegou na quarta noite foi o Davi. Leia o papel de novo.',
  5: 'Última noite. Amanhã você recebe tudo. Só não mexa no letreiro. Ele precisa ficar aceso. Eles precisam achar o caminho.',
};
export const DAVI = {
  2: ['Alô? Aqui é o Davi, do turno da noite. Eu já saí daí? No meu relógio ainda são três e trinta e três.', 'Você está usando o meu crachá? Tudo bem. Eu não preciso mais dele.'],
  3: ['É o Davi. Eles só ficam se alguém atende. Eu atendi todo mundo. Eu era muito educado.', 'Aqui tem um posto também. Igual. Só que ninguém amanhece.'],
  4: ['Escuta rápido. É o letreiro que chama. O Osmar sabe. Quando o carro vier vazio na última noite, não entre. Apague a luz.', 'O quadro de luz. Aí atrás do balcão. Lembra disso.'],
  5: ['Está quase. Quando ele chegar, desligue o letreiro no quadro. Eu quero ir para casa.', 'Obrigado por atender. Ninguém mais atendia.'],
};
export const FONE = [ // chamadas normais
  { n: 'Voz rouca', f: 'É da pizzaria?', o: [['É engano', 'Ah. Então quem comeu a pizza?', 2], ['Aqui é um posto', 'Posto? Vocês têm pizza?', 2]] },
  { n: 'Caminhoneiro', f: 'Companheiro, como está o tempo aí na BR? Vou passar de madrugada.', o: [['Dá para passar', 'Valeu. Deixa um café separado.', 3], ['Melhor esperar', 'Vou dormir na cabine, então. Obrigado.', 3]] },
  { n: 'Senhora', f: 'Meu marido saiu para abastecer e ainda não voltou. Camisa xadrez, bigode. Ele passou aí?', o: [['Passou sim', 'Graças a Deus. Ele saiu em 1994.', -4], ['Não vi', 'Todo ano eu pergunto. Boa noite, meu filho.', 2]] },
  { n: 'Pesquisa', f: 'De zero a dez, quanto você recomendaria trabalhar sozinho?', o: [['Dez', 'Anotado. Dez.', 3], ['Zero', 'Anotado. E quem é essa pessoa aí atrás de você?', -5]] },
  { n: 'Criança', f: 'Oi. Eu tô vendo você daqui. Sua camisa é bonita.', o: [['Quem é?', 'Desculpa, moço! Vou desligar, minha mãe acordou.', 1], ['Desligar', '', 1]] },
];
export const FONE_RUIM = ['Alô? Alô? Tem alguém aí? …É a sua voz. É você que está ligando.', 'Não desligue. Ele só anda quando você desliga.', 'Eu conto trinta e três respirações suas desde que a loja abriu.', 'Vire para trás devagar. Isso. Agora de novo.'];
export const CLIENTES = [
  { f: 'Um café e um pão de queijo. Dirigi doze horas hoje.', p: 'Vou até Petrolina. Se eu parar, eu durmo.', v: 14 },
  { f: 'Tem carregador de celular? O meu morreu bem na hora do mapa.', p: 'Perdido, eu? Só um pouco.', v: 35 },
  { f: 'Boa noite! Que lugar bonito para se trabalhar, hein?', p: 'Estou brincando. Dá medo, né?', v: 12 },
  { f: 'Duas águas. E, se tiver, alguma coisa para dor de cabeça.', p: 'É o zumbido dessas lâmpadas. Você não escuta?', v: 18 },
  { f: 'Você acredita que eu vi um bicho enorme na pista? Era um jumento.', p: 'Um jumento bem calmo, por sinal.', v: 9 },
  { f: 'Preciso de gelo. Muito gelo. Não faça pergunta.', p: 'É para cerveja! Que cara é essa?', v: 40, e: 1 },
  { f: 'Não olha assim. O sangue é meu. Bati o nariz no volante.', p: 'Curativo, por favor. Está ardendo de verdade.', v: 22, e: 1 },
  { f: 'Você é novo aqui. Eles sempre são novos aqui.', p: 'Passo toda semana, uai. Vendo queijo.', v: 16, e: 1 },
  { f: '…', p: 'Desculpa. Faz três dias que não falo com ninguém. Um café.', v: 7, e: 1 },
  { f: 'Me vê uma vela, um isqueiro e uma pá.', p: 'Aniversário e jardim. Nessa ordem.', v: 48, e: 1 },
  { f: 'O senhor viu meu cachorro? Ele responde por Diabo.', p: 'Ele é um amor. O nome foi ideia do meu neto.', v: 10, e: 1 },
  { f: 'Vou levar esse bolinho. Está na validade?', p: 'Venceu ontem? Ontem não conta.', v: 6 },
];
export const REPETE = { f: 'Um café e um chiclete. A estrada está vazia hoje.', p: ['Acho que é a primeira vez que paro aqui.', 'Primeira vez que paro aqui. Lugar simpático.', 'Primeira vez. Primeira vez. Primeira vez.'], v: 11 };
export const RUINS = {
  olhos: [['Boa noite. Está frio aí dentro de você?', 'Pergunte de novo. Eu gosto de abrir a boca.'], ['Quero o que o último cliente levou.', 'Ele não levou nada. Ele ficou.'], ['Um café, por favor. Sem piscar.', 'Meus olhos? É só a luz.']],
  camera: [['Oi. Só um café, por favor.', 'Por que você olha tanto para essa tela?'], ['Boa noite! Vou querer uma água.', 'Aquilo ali filma mesmo? Que pena.']],
  cartaz: [['Uma água. Estou andando faz muito tempo.', 'Esse no papel? Parece comigo, né? Já me falaram.'], ['Pode me dizer que dia é hoje?', 'Já? Minha família deve ter parado de procurar.']],
  dinheiro: [['Um maço de cigarro. Só tenho nota de mil cruzeiros, serve?', 'Recebi hoje. O banco abriu cedo, em oitenta e sete.'], ['Quanto é o guaraná? Tenho aqui dois mil cruzeiros.', 'Nota nova. Olha, ainda está úmida da terra.']],
};
export const MOTOR = [
  { f: 'Opa! Põe {v} de comum, por favor.', p: 'Viagem longa. A patroa está dormindo aí atrás.' }, { f: '{v} reais. E rápido, que a noite está estranha.', p: 'Passei três vezes pela mesma placa. Três!' },
  { f: '{v} de diesel, chefe. O rádio só pega chiado aqui.', p: 'De vez em quando ele fala o meu nome. Coisa de rádio.' }, { f: 'Boa noite. {v}, por favor. Esse barulho no porta-malas é o cachorro.', p: 'Quer ver? Rex, dá oi. …Ele é tímido.', e: 1 },
  { f: 'Bota {v}. Eu dormi no volante e acordei aqui, estacionado.', p: 'Sorte, né? Muita sorte.', e: 1 },
];
export const FIM = {
  carona: ['CARONA', 'O banco está quente. A porta fecha sozinha. No retrovisor, o posto continua aceso, e tem alguém com o seu uniforme atrás do balcão, acenando.'],
  efetivado: ['EFETIVADO', 'São seis horas. O sol não nasce. O telefone toca e é o Osmar: “Parabéns. A vaga é sua.” No mural, o cartaz de desaparecido já tem o seu rosto.'],
  luz: ['ÚLTIMA LUZ', 'O letreiro apaga. Na pista, dezenas de faróis param, dão meia-volta e somem. Um rapaz de crachá sai de trás do balcão, agradece e vai embora a pé. Atrás dele, amanhece.'],
};
