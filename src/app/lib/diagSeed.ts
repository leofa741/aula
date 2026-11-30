// Preguntas de ejemplo para arrancar. Los fragmentos de código están en Java,
// con sintaxis que también se lee bien desde C#.

type Seed = {
  subject: string;
  topic: string;
  level: 1 | 2 | 3;
  type: 'choice' | 'predict' | 'bug';
  prompt: string;
  code?: string;
  options: string[];
  correct: number; // índice de la opción correcta
  explanation: string;
};

export const SEED: Seed[] = [
  /* ───────── POO ───────── */
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Qué es una clase en la programación orientada a objetos?',
    options: [
      'Una instancia concreta con valores ya cargados',
      'Un molde que define los atributos y el comportamiento de los objetos',
      'Una función que se ejecuta al iniciar el programa',
      'Una variable que guarda otros datos',
    ],
    correct: 1,
    explanation: 'La clase es el molde (atributos y métodos). Los objetos son las instancias que se crean a partir de ese molde.',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Cómo se llama el proceso de crear un objeto a partir de una clase?',
    options: ['Herencia', 'Instanciación', 'Encapsulamiento', 'Compilación'],
    correct: 1,
    explanation: 'Instanciar es crear un objeto concreto de una clase, por ejemplo con new Persona("Ana").',
  },
  {
    subject: 'poo', topic: 'Encapsulamiento', level: 1, type: 'choice',
    prompt: '¿Para qué sirve declarar un atributo como private?',
    options: [
      'Para que cualquier clase pueda modificarlo',
      'Para que solo se pueda acceder desde dentro de la propia clase, protegiendo su estado',
      'Para que el atributo sea una constante',
      'Para que se copie automáticamente a todas las clases',
    ],
    correct: 1,
    explanation: 'Con private el estado interno queda protegido: solo se modifica a través de los métodos de la clase.',
  },
  {
    subject: 'poo', topic: 'Constructores', level: 2, type: 'predict',
    prompt: '¿Qué imprime este programa?',
    code: `class Persona {
    String nombre;
    Persona(String nombre) { this.nombre = nombre; }
}

Persona p = new Persona("Ana");
System.out.println(p.nombre);`,
    options: ['Ana', 'null', 'nombre', 'Error de compilación'],
    correct: 0,
    explanation: 'El constructor recibe "Ana" y la guarda en this.nombre, por eso al imprimir p.nombre se ve Ana.',
  },
  {
    subject: 'poo', topic: 'Herencia', level: 2, type: 'choice',
    prompt: 'Si la clase Perro hereda de Animal, ¿qué relación se está expresando?',
    options: ['Perro tiene un Animal', 'Perro es un Animal', 'Perro usa un Animal', 'Animal es un Perro'],
    correct: 1,
    explanation: 'La herencia expresa una relación "es un": un Perro es un tipo de Animal.',
  },
  {
    subject: 'poo', topic: 'Encapsulamiento', level: 2, type: 'bug',
    prompt: '¿Qué problema tiene este código?',
    code: `class Cuenta {
    private double saldo;
}

Cuenta c = new Cuenta();
c.saldo = 500;`,
    options: [
      'saldo es private y no se puede acceder desde fuera de Cuenta',
      'Falta el constructor, que es obligatorio',
      'double no admite el valor 500',
      'La clase debería ser abstracta',
    ],
    correct: 0,
    explanation: 'Un atributo private solo se accede desde su clase. Desde afuera hace falta un método, como depositar().',
  },
  {
    subject: 'poo', topic: 'Polimorfismo', level: 3, type: 'predict',
    prompt: '¿Qué imprime este programa?',
    code: `class Animal {
    void sonido() { System.out.println("..."); }
}
class Perro extends Animal {
    void sonido() { System.out.println("Guau"); }
}

Animal a = new Perro();
a.sonido();`,
    options: ['...', 'Guau', 'Error de compilación', 'null'],
    correct: 1,
    explanation: 'Con polimorfismo se ejecuta el método del objeto real (Perro), aunque la variable sea de tipo Animal.',
  },
  {
    subject: 'poo', topic: 'Interfaces', level: 3, type: 'choice',
    prompt: '¿Cuál es una diferencia real entre una interfaz y una clase abstracta?',
    options: [
      'Una clase puede implementar varias interfaces, pero heredar de una sola clase abstracta',
      'Las interfaces pueden instanciarse y las clases abstractas no',
      'Las clases abstractas no pueden tener métodos',
      'No hay diferencia: son sinónimos',
    ],
    correct: 0,
    explanation: 'Java y C# permiten herencia simple de clases, pero una clase puede implementar muchas interfaces.',
  },
  {
    subject: 'poo', topic: 'Composición', level: 3, type: 'choice',
    prompt: 'Un Auto tiene un Motor que no existe sin el auto. ¿Qué relación conviene modelar?',
    options: [
      'Herencia: Auto hereda de Motor',
      'Composición: Auto contiene un Motor',
      'Implementación de una interfaz',
      'Ninguna: son clases independientes',
    ],
    correct: 1,
    explanation: 'Es una relación "tiene un" donde la parte depende del todo: composición, no herencia.',
  },

  /* ───────── Algoritmos ───────── */
  {
    subject: 'algoritmos', topic: 'Conceptos básicos', level: 1, type: 'choice',
    prompt: '¿Qué es un algoritmo?',
    options: [
      'Un lenguaje de programación',
      'Una secuencia finita de pasos ordenados para resolver un problema',
      'Un programa ya compilado',
      'Un tipo de variable',
    ],
    correct: 1,
    explanation: 'Un algoritmo es el método (los pasos), independiente del lenguaje en que luego se escriba.',
  },
  {
    subject: 'algoritmos', topic: 'Variables y tipos', level: 1, type: 'choice',
    prompt: '¿Qué es una variable?',
    options: [
      'Un espacio con nombre que guarda un valor que puede cambiar durante la ejecución',
      'Una instrucción que repite código',
      'Un valor que nunca puede modificarse',
      'El resultado final del programa',
    ],
    correct: 0,
    explanation: 'Una variable tiene nombre, tipo y un valor que puede cambiar a lo largo del programa.',
  },
  {
    subject: 'algoritmos', topic: 'Variables y tipos', level: 1, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `int a = 7;
int b = 2;
System.out.println(a / b);`,
    options: ['3.5', '3', '4', 'Error de compilación'],
    correct: 1,
    explanation: 'Con dos enteros la división es entera: 7 / 2 = 3 (se descarta el resto).',
  },
  {
    subject: 'algoritmos', topic: 'Bucles', level: 2, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `int suma = 0;
for (int i = 1; i <= 4; i++) {
    suma += i;
}
System.out.println(suma);`,
    options: ['10', '6', '4', '15'],
    correct: 0,
    explanation: 'Suma 1 + 2 + 3 + 4 = 10. El bucle corre mientras i sea menor o igual a 4.',
  },
  {
    subject: 'algoritmos', topic: 'Condicionales', level: 2, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `int x = 15;
if (x > 10) {
    System.out.println("A");
} else if (x > 5) {
    System.out.println("B");
}
System.out.println("C");`,
    options: ['Solo A', 'A y después C', 'B y después C', 'Solo C'],
    correct: 1,
    explanation: 'x > 10 es verdadero, entra al primer bloque y salta el else if. El println("C") está fuera del if, así que siempre se ejecuta.',
  },
  {
    subject: 'algoritmos', topic: 'Bucles', level: 2, type: 'bug',
    prompt: '¿Qué problema tiene este código?',
    code: `int i = 0;
while (i < 5) {
    System.out.println(i);
}`,
    options: [
      'Nunca se incrementa i: el bucle es infinito',
      'while no admite condiciones con <',
      'println no puede usarse dentro de un bucle',
      'i debería ser de tipo String',
    ],
    correct: 0,
    explanation: 'Falta i++ dentro del bucle. La condición i < 5 nunca deja de cumplirse.',
  },
  {
    subject: 'algoritmos', topic: 'Recursividad', level: 3, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `static int f(int n) {
    if (n <= 1) return 1;
    return n * f(n - 1);
}

System.out.println(f(4));`,
    options: ['10', '24', '12', 'Nunca termina'],
    correct: 1,
    explanation: 'Es el factorial: 4 × 3 × 2 × 1 = 24.',
  },
  {
    subject: 'algoritmos', topic: 'Búsqueda y orden', level: 3, type: 'choice',
    prompt: 'Para buscar un valor en una lista ya ordenada de 1.000.000 de elementos, ¿qué algoritmo hace menos comparaciones?',
    options: ['Búsqueda lineal', 'Búsqueda binaria', 'Recorrer la lista de atrás hacia adelante', 'Reordenar la lista y buscar de nuevo'],
    correct: 1,
    explanation: 'La búsqueda binaria descarta la mitad en cada paso: unas 20 comparaciones contra hasta un millón de la lineal.',
  },
  {
    subject: 'algoritmos', topic: 'Recursividad', level: 3, type: 'bug',
    prompt: '¿Qué falla al ejecutar cuenta(3)?',
    code: `static int cuenta(int n) {
    return cuenta(n - 1) + 1;
}`,
    options: [
      'No tiene caso base: la recursión no termina y desborda la pila',
      'Una función recursiva no puede devolver int',
      'n - 1 no es una operación válida',
      'Siempre hay que usar un bucle for en lugar de recursión',
    ],
    correct: 0,
    explanation: 'Toda función recursiva necesita un caso base (por ejemplo, if (n == 0) return 0;) que corte las llamadas.',
  },
];

export function seedDocs(createdBy?: string) {
  return SEED.map((s) => ({
    subject: s.subject,
    topic: s.topic,
    level: s.level,
    type: s.type,
    prompt: s.prompt,
    code: s.code ?? '',
    options: s.options.map((text, i) => ({ id: 'abcde'[i], text })),
    correctId: 'abcde'[s.correct],
    explanation: s.explanation,
    active: true,
    createdBy,
  }));
}
