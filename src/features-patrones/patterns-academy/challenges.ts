import type { PatternChallenge } from './types';

export const PATTERN_CHALLENGES: PatternChallenge[] = [
  {
    id: 'strategy', level: 1, pattern: 'Strategy', title: 'Formas de pago (Strategy)',
    story: 'Una tienda online acepta pagar con tarjeta, con transferencia y en efectivo. Hoy el código de cobro es un "if" gigante: cada vez que se agrega una forma de pago hay que tocar la clase de la compra y se rompen cosas. Rediseñalo para que agregar una forma de pago nueva no obligue a modificar la compra.',
    variants: 3,
    badCode: `class Compra {
  cobrar(metodo: string, monto: number) {
    if (metodo === 'tarjeta') {
      // ...lógica de tarjeta
    } else if (metodo === 'transferencia') {
      // ...lógica de transferencia
    } else if (metodo === 'efectivo') {
      // ...lógica de efectivo
    }
    // cada forma nueva = editar este método
  }
}`,
    learn: ['Qué problema resuelve Strategy', 'Programar contra una interfaz y no contra una clase concreta', 'Por qué el contexto no debe conocer las variantes'],
    hints: [
      'Lo que cambia es "cómo se paga". Eso se separa del resto de la compra.',
      'Creá una interfaz que defina qué hace una forma de pago (por ejemplo, un método pagar) y una clase por cada forma de pago que la implemente.',
      'La clase Compra guarda una referencia a la INTERFAZ, nunca a una forma de pago concreta. Usá una asociación.',
    ],
    extendDemo: `// Agregar "Criptomoneda" ahora es UNA clase nueva.
// La clase Compra no se toca:
class Criptomoneda implements MedioDePago {
  pagar(): void { /* ... */ }
}`,
    whenNot: 'Si solo existen 2 variantes y es casi seguro que no habrá más, un simple "if" es más claro. Strategy vale la pena cuando las variantes crecen o cambian seguido.',
    lesson: 'Strategy separa lo que cambia (el algoritmo) de lo que no. La clase que lo usa solo conoce la interfaz, así que agregar variantes no la modifica.',
  },
  {
    id: 'factory', level: 2, pattern: 'Factory Method', title: 'Notificaciones (Factory)',
    story: 'Un sistema envía notificaciones por email, por SMS o por notificación push. Hoy, cada parte del programa que necesita notificar hace "new" de la clase que corresponde y conoce todos los detalles de cada canal. Rediseñalo para que el resto del programa pida una notificación a una fábrica y la use sin saber de qué clase es.',
    variants: 3,
    badCode: `class Alertas {
  avisar(canal: string, texto: string) {
    let n;
    if (canal === 'email') n = new NotificacionEmail();
    else if (canal === 'sms') n = new NotificacionSms();
    else n = new NotificacionPush();
    n.enviar(texto);
    // esta clase conoce TODOS los canales concretos
  }
}`,
    learn: ['Qué es una fábrica y qué evita', 'Quién conoce las clases concretas y quién no', 'La diferencia entre crear y usar'],
    hints: [
      'Definí una interfaz común para todas las notificaciones y una clase por canal.',
      'La fábrica es la ÚNICA que conoce las clases concretas: tiene un método que crea y devuelve la notificación correcta.',
      'El cliente (quien quiere notificar) usa la fábrica y la interfaz, pero nunca las clases concretas.',
    ],
    extendDemo: `// Agregar "WhatsApp": una clase nueva y una línea en la fábrica.
// El cliente no cambia:
class NotificacionWhatsapp implements Notificacion {
  enviar(): void { /* ... */ }
}`,
    whenNot: 'Si siempre se crea la misma clase y no hay variantes, la fábrica es un intermediario inútil: usá "new" directamente.',
    lesson: 'Factory centraliza el "new". Solo la fábrica conoce las clases concretas; el cliente depende de la interfaz.',
  },
  {
    id: 'observer', level: 3, pattern: 'Observer', title: 'Cotización del dólar (Observer)',
    story: 'Una app muestra la cotización del dólar. Cuando cambia, hay que avisar a la pantalla web, a la app del celular y a un servicio de alertas por correo. Hoy la clase Cotización llama a mano a cada uno y hay que editarla cada vez que aparece un nuevo interesado. Rediseñalo para que los interesados se suscriban solos y la cotización los avise sin conocerlos.',
    variants: 3,
    badCode: `class Cotizacion {
  cambiar(valor: number) {
    this.valor = valor;
    pantallaWeb.refrescar(valor);
    appCelular.refrescar(valor);
    alertasCorreo.enviar(valor);
    // un interesado nuevo = editar esta clase
  }
}`,
    learn: ['Qué es el patrón Observer', 'Quién avisa y quién se entera', 'Por qué el sujeto guarda una LISTA de la interfaz'],
    hints: [
      'Los interesados tienen algo en común: todos "reaccionan al cambio". Eso es una interfaz con un método (por ejemplo actualizar).',
      'El sujeto (la cotización) guarda una LISTA de esa interfaz: usá una asociación y marcá "guarda varios".',
      'El sujeto necesita métodos para suscribir, desuscribir y notificar a todos.',
    ],
    extendDemo: `// Un interesado nuevo se suscribe sin tocar la cotización:
class PanelTelegram implements Observador {
  actualizar(): void { /* ... */ }
}
cotizacion.suscribir(new PanelTelegram());`,
    whenNot: 'Si hay un único interesado y nunca habrá más, una llamada directa es más simple. Y si hay cadenas de avisos muy largas, cuidado: puede ser difícil de seguir.',
    lesson: 'Observer invierte el aviso: el sujeto no conoce a los interesados, solo a la interfaz. Los interesados se suscriben y se desuscriben cuando quieren.',
  },
  {
    id: 'repository', level: 4, pattern: 'Repository', title: 'Acceso a datos (Repository)',
    story: 'Un servicio de usuarios guarda y busca usuarios directamente con las consultas de MongoDB. Ahora hay que poder hacer pruebas sin base de datos real (con los datos en memoria) y quizás cambiar de base más adelante. Rediseñalo para que el servicio no sepa nada de MongoDB.',
    variants: 2,
    badCode: `class ServicioUsuarios {
  async registrar(u: Usuario) {
    await mongo.collection('usuarios').insertOne(u);
    // el servicio está atado a MongoDB:
    // imposible probarlo sin una base real
  }
}`,
    learn: ['Separar la lógica de negocio del acceso a datos', 'Por qué el repositorio se define como interfaz', 'Cómo esto permite probar con datos en memoria'],
    hints: [
      'Definí una INTERFAZ de repositorio con las operaciones que el servicio necesita (guardar, buscar...).',
      'Hacé dos implementaciones: una para la base real y otra en memoria para las pruebas.',
      'El servicio guarda una referencia a la interfaz, no a ninguna implementación. Y el repositorio maneja una entidad (por ejemplo Usuario).',
    ],
    extendDemo: `// Cambiar de MongoDB a PostgreSQL: una implementación nueva.
// El servicio no se toca:
class RepositorioUsuariosPostgres implements RepositorioUsuarios {
  guardar(): void { /* ... */ }
  buscar(): void { /* ... */ }
}`,
    whenNot: 'En un script chico o un prototipo descartable, agregar repositorios es burocracia. Conviene cuando la lógica de negocio crece o necesitás probarla de forma aislada.',
    lesson: 'Repository esconde de dónde vienen los datos. El servicio habla con una interfaz, y por eso se puede probar con datos en memoria o cambiar de base sin tocarlo.',
  },
];

export const getPatternChallenge = (id: string | null) => PATTERN_CHALLENGES.find((c) => c.id === id) ?? null;

export const LINK_INFO = {
  implement: { name: 'Implementa', text: 'Una clase cumple el contrato de una interfaz. Línea punteada con triángulo vacío, de la clase hacia la interfaz.' },
  inherit: { name: 'Hereda', text: 'Una clase es un caso particular de otra. Línea continua con triángulo vacío, de la hija hacia la madre.' },
  assoc: { name: 'Tiene (asociación)', text: 'Una clase guarda una referencia a otra como campo. Flecha continua, de la que guarda hacia la guardada.' },
  depend: { name: 'Usa o crea (dependencia)', text: 'Una clase usa o crea a otra de forma pasajera, sin guardarla. Flecha punteada.' },
} as const;
