import type { Challenge } from './types';

export const CHALLENGES: Challenge[] = [
  {
    id: 'biblioteca', level: 1, title: 'La biblioteca del barrio',
    story: 'La biblioteca del barrio quiere un sistema. El bibliotecario registra a los socios, presta los libros y los recibe cuando los devuelven. Los socios pueden buscar libros en el catálogo.',
    learn: ['Qué es un actor y qué es un caso de uso', 'Dónde va el límite del sistema', 'Cómo nombrar un caso de uso (verbo + objeto)'],
    hints: [
      'Empezá por el rectángulo: es el límite del sistema. Todo lo que hace el sistema va adentro; las personas quedan afuera.',
      'Los actores son quienes usan el sistema, no lo que el sistema guarda. Buscá a las personas en la historia.',
      'Un caso de uso es algo que un actor logra con el sistema. Se nombra con un verbo: "Prestar libro", no "Libro".',
      'Conectá cada actor con los casos de uso en los que participa usando la asociación.',
    ],
    actors: [
      { id: 'bibliotecario', label: 'Bibliotecario', aliases: ['bibliotecario', 'bibliotecaria', 'encargado', 'empleado'], hint: 'Falta quien atiende el mostrador y maneja los préstamos.' },
      { id: 'socio', label: 'Socio', aliases: ['socio', 'lector', 'usuario', 'miembro', 'socia'], hint: 'Falta quien busca libros en el catálogo.' },
    ],
    usecases: [
      { id: 'registrar-socio', label: 'Registrar socio', aliases: ['registrar socio', 'dar de alta socio', 'alta de socio', 'inscribir socio', 'registrar nuevo socio'], hint: 'Antes de prestar algo, la biblioteca tiene que conocer a la persona. ¿Qué hace el bibliotecario con los socios nuevos?' },
      { id: 'prestar-libro', label: 'Prestar libro', aliases: ['prestar libro', 'registrar prestamo', 'realizar prestamo', 'prestar un libro'], hint: 'Falta lo principal de una biblioteca: entregar un libro a un socio.' },
      { id: 'devolver-libro', label: 'Devolver libro', aliases: ['devolver libro', 'recibir libro', 'registrar devolucion', 'recibir devolucion'], hint: 'Lo que se presta, vuelve. ¿Qué pasa cuando el socio trae el libro?' },
      { id: 'buscar-libro', label: 'Buscar libro', aliases: ['buscar libro', 'consultar catalogo', 'buscar en el catalogo', 'consultar libro', 'buscar libros'], hint: 'Los socios pueden mirar qué hay disponible. ¿Cómo se llama esa acción?' },
    ],
    links: [
      { kind: 'association', from: 'bibliotecario', to: 'registrar-socio', hint: 'Conectá al bibliotecario con el caso de uso de dar de alta socios.' },
      { kind: 'association', from: 'bibliotecario', to: 'prestar-libro', hint: 'El bibliotecario es quien presta: conectalo con ese caso de uso.' },
      { kind: 'association', from: 'bibliotecario', to: 'devolver-libro', hint: 'El bibliotecario también recibe las devoluciones: falta esa conexión.' },
      { kind: 'association', from: 'socio', to: 'buscar-libro', hint: 'El socio participa en la búsqueda: falta conectarlos.' },
    ],
    entities: [
      { name: 'Socio', usecaseIds: ['registrar-socio', 'prestar-libro'], attrs: [{ name: 'numeroSocio', type: 'string' }, { name: 'nombre', type: 'string' }, { name: 'email', type: 'string' }], why: 'El sistema tiene que recordar quién es cada socio. "Registrar socio" crea uno y "Prestar libro" necesita saber a quién se lo presta.' },
      { name: 'Libro', usecaseIds: ['prestar-libro', 'devolver-libro', 'buscar-libro'], attrs: [{ name: 'isbn', type: 'string' }, { name: 'titulo', type: 'string' }, { name: 'autor', type: 'string' }, { name: 'disponible', type: 'boolean' }], why: 'Los libros son lo que se busca, se presta y se devuelve: tres casos de uso giran alrededor de él.' },
      { name: 'Prestamo', usecaseIds: ['prestar-libro', 'devolver-libro'], attrs: [{ name: 'fechaPrestamo', type: 'Date' }, { name: 'fechaDevolucion', type: 'Date' }], why: 'Prestar no es solo "un libro" ni "un socio": es un hecho con fecha que une a los dos. Por eso merece su propia clase.' },
    ],
    entityRelations: [
      { from: 'Prestamo', to: 'Socio', label: 'lo hace', fromMult: '*', toMult: '1', why: 'Un socio puede tener muchos préstamos, pero cada préstamo es de un solo socio.' },
      { from: 'Prestamo', to: 'Libro', label: 'de', fromMult: '*', toMult: '1', why: 'Un libro se presta muchas veces a lo largo del tiempo; cada préstamo es de un libro.' },
    ],
    lesson: 'Los actores quedan afuera del sistema y los casos de uso adentro. Cada caso de uso se nombra con un verbo y describe algo que el actor quiere lograr.',
  },
  {
    id: 'cajero', level: 2, title: 'El cajero automático',
    story: 'Un cliente usa el cajero para retirar dinero y para consultar su saldo. En los dos casos, el cajero siempre le pide el PIN antes de continuar.',
    learn: ['Cuándo usar «include»', 'Cómo evitar repetir lo mismo en varios casos de uso', 'La dirección de la flecha de «include»'],
    hints: [
      'Hay un solo actor: la persona que usa el cajero.',
      '"Pedir el PIN" pasa SIEMPRE en los dos casos de uso. Cuando algo se repite siempre, se separa en su propio caso de uso.',
      'Usá «include»: la flecha sale del caso de uso que necesita al otro y apunta al caso de uso incluido.',
    ],
    actors: [{ id: 'cliente', label: 'Cliente', aliases: ['cliente', 'usuario', 'titular', 'persona'], hint: 'Falta la persona que usa el cajero.' }],
    usecases: [
      { id: 'retirar-dinero', label: 'Retirar dinero', aliases: ['retirar dinero', 'extraer dinero', 'retirar efectivo', 'sacar dinero'], hint: 'Falta el caso de uso principal del cajero: sacar plata.' },
      { id: 'consultar-saldo', label: 'Consultar saldo', aliases: ['consultar saldo', 'ver saldo', 'consultar cuenta'], hint: 'Falta el caso de uso para ver cuánto dinero hay en la cuenta.' },
      { id: 'validar-pin', label: 'Validar PIN', aliases: ['validar pin', 'verificar pin', 'ingresar pin', 'autenticar cliente', 'validar clave', 'autenticar usuario', 'pedir pin'], hint: 'Falta lo que se repite en los dos casos: comprobar que quien está ahí es el dueño de la tarjeta.' },
    ],
    links: [
      { kind: 'association', from: 'cliente', to: 'retirar-dinero', hint: 'Conectá al cliente con "retirar dinero".' },
      { kind: 'association', from: 'cliente', to: 'consultar-saldo', hint: 'Conectá al cliente con "consultar saldo".' },
      { kind: 'include', from: 'retirar-dinero', to: 'validar-pin', hint: 'Retirar dinero SIEMPRE incluye validar el PIN: falta un «include» (sale de retirar y apunta a validar).' },
      { kind: 'include', from: 'consultar-saldo', to: 'validar-pin', hint: 'Consultar saldo también SIEMPRE necesita el PIN: falta ese «include».' },
    ],
    entities: [
      { name: 'Cuenta', usecaseIds: ['retirar-dinero', 'consultar-saldo'], attrs: [{ name: 'numero', type: 'string' }, { name: 'saldo', type: 'number' }], why: 'Retirar cambia el saldo y consultar lo lee: los dos casos de uso trabajan sobre la cuenta.' },
      { name: 'Tarjeta', usecaseIds: ['validar-pin'], attrs: [{ name: 'numero', type: 'string' }, { name: 'pinCifrado', type: 'string' }, { name: 'intentosFallidos', type: 'number' }], why: 'Para validar el PIN el sistema compara con lo que guarda la tarjeta. Nunca se guarda el PIN en claro: por eso "cifrado".' },
    ],
    entityRelations: [{ from: 'Tarjeta', to: 'Cuenta', label: 'da acceso a', fromMult: '*', toMult: '1', why: 'Una cuenta puede tener varias tarjetas, y cada tarjeta da acceso a una sola cuenta.' }],
    lesson: '«include» es para lo que SIEMPRE ocurre dentro de otro caso de uso. Así lo escribís una vez y lo reutilizás.',
  },
  {
    id: 'tienda', level: 3, title: 'La tienda online',
    story: 'En una tienda online, el cliente realiza compras. Para terminar una compra siempre tiene que pagar. Si tiene un cupón, puede aplicarlo, pero no es obligatorio. El administrador carga y gestiona los productos.',
    learn: ['Diferencia entre «include» (siempre) y «extend» (a veces)', 'Cuándo aparece un segundo actor', 'La dirección de la flecha de «extend»'],
    hints: [
      'Hay dos actores con objetivos muy distintos.',
      'Pagar ocurre SIEMPRE al comprar → «include».',
      'Aplicar un cupón ocurre A VECES (solo si tiene uno) → «extend». La flecha sale del que extiende y apunta al caso de uso base.',
    ],
    actors: [
      { id: 'cliente', label: 'Cliente', aliases: ['cliente', 'comprador', 'usuario'], hint: 'Falta quien compra en la tienda.' },
      { id: 'administrador', label: 'Administrador', aliases: ['administrador', 'admin', 'vendedor', 'gerente'], hint: 'Falta quien se encarga de que haya productos en la tienda.' },
    ],
    usecases: [
      { id: 'realizar-compra', label: 'Realizar compra', aliases: ['realizar compra', 'comprar', 'comprar producto', 'comprar productos', 'hacer compra'], hint: 'Falta el caso de uso central de una tienda.' },
      { id: 'pagar', label: 'Pagar', aliases: ['pagar', 'pagar compra', 'realizar pago', 'procesar pago', 'efectuar pago'], hint: 'Falta el paso que siempre ocurre para cerrar una compra.' },
      { id: 'aplicar-cupon', label: 'Aplicar cupón', aliases: ['aplicar cupon', 'usar cupon', 'aplicar descuento', 'canjear cupon'], hint: 'Falta lo que solo ocurre si el cliente tiene un cupón.' },
      { id: 'gestionar-productos', label: 'Gestionar productos', aliases: ['gestionar productos', 'administrar productos', 'cargar productos', 'gestionar producto', 'cargar producto'], hint: 'Falta lo que hace el administrador con el catálogo.' },
    ],
    links: [
      { kind: 'association', from: 'cliente', to: 'realizar-compra', hint: 'Conectá al cliente con la compra.' },
      { kind: 'association', from: 'administrador', to: 'gestionar-productos', hint: 'Conectá al administrador con la gestión de productos.' },
      { kind: 'include', from: 'realizar-compra', to: 'pagar', hint: 'Pagar es obligatorio dentro de la compra: falta un «include».' },
      { kind: 'extend', from: 'aplicar-cupon', to: 'realizar-compra', hint: 'El cupón es opcional: falta un «extend» que sale de "aplicar cupón" y apunta a la compra.' },
    ],
    entities: [
      { name: 'Producto', usecaseIds: ['realizar-compra', 'gestionar-productos'], attrs: [{ name: 'nombre', type: 'string' }, { name: 'precio', type: 'number' }, { name: 'stock', type: 'number' }], why: 'El administrador los carga y el cliente los compra.' },
      { name: 'Pedido', usecaseIds: ['realizar-compra'], attrs: [{ name: 'fecha', type: 'Date' }, { name: 'total', type: 'number' }, { name: 'estado', type: 'string' }], why: 'Una compra es un hecho con fecha, total y estado. Necesita guardarse.' },
      { name: 'Pago', usecaseIds: ['pagar'], attrs: [{ name: 'monto', type: 'number' }, { name: 'metodo', type: 'string' }, { name: 'fecha', type: 'Date' }], why: 'El pago es un registro aparte del pedido: puede fallar, reintentarse o reembolsarse.' },
      { name: 'Cupon', usecaseIds: ['aplicar-cupon'], attrs: [{ name: 'codigo', type: 'string' }, { name: 'descuento', type: 'number' }, { name: 'vence', type: 'Date' }], why: 'El sistema debe saber qué cupones existen y cuánto descuentan.' },
    ],
    entityRelations: [
      { from: 'Pedido', to: 'Producto', label: 'contiene', fromMult: '*', toMult: '1..*', why: 'Un pedido tiene uno o más productos, y un producto puede estar en muchos pedidos.' },
      { from: 'Pago', to: 'Pedido', label: 'paga', fromMult: '1..*', toMult: '1', why: 'Un pedido se paga con al menos un pago; cada pago corresponde a un pedido.' },
      { from: 'Pedido', to: 'Cupon', label: 'usa', fromMult: '*', toMult: '0..1', why: 'Un pedido puede usar un cupón o ninguno.' },
    ],
    lesson: '«include» = siempre; «extend» = a veces, bajo una condición. La pregunta clave: ¿ocurre en todos los casos o solo en algunos?',
  },
];

export const getChallenge = (id: string | null) => CHALLENGES.find((c) => c.id === id) ?? null;

export const LINK_HELP = {
  association: { name: 'Asociación', short: 'participa en', text: 'Une a un actor con un caso de uso en el que participa. Es una línea simple, sin flecha.' },
  include: { name: '«include»', short: 'siempre incluye', text: 'El caso de uso A SIEMPRE usa a B para completarse. La flecha sale de A y apunta a B.' },
  extend: { name: '«extend»', short: 'a veces extiende', text: 'B es un paso OPCIONAL que se agrega a A solo bajo una condición. La flecha sale de B y apunta a A.' },
  generalization: { name: 'Generalización', short: 'es un tipo de', text: 'Algo es un caso particular de otra cosa (por ejemplo, "Administrador" es un tipo de "Usuario"). La flecha sale del hijo y apunta al padre.' },
} as const;
