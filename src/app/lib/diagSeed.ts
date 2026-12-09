// Banco inicial: 12 preguntas por materia (4 por nivel de dificultad) para las 5 materias.
// Los fragmentos de código están en Java, con sintaxis que también se lee bien desde C#.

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
  /* ───────── ALGORITMOS (ampliación) ───────── */
  {
    subject: 'algoritmos', topic: 'Bucles', level: 1, type: 'choice',
    prompt: '¿Qué estructura usarías para repetir un bloque de instrucciones mientras se cumpla una condición?',
    options: ['Un condicional if', 'Un bucle while', 'Una función', 'Un comentario'],
    correct: 1,
    explanation: 'El bucle while repite su bloque mientras la condición sea verdadera. El if solo decide si el bloque se ejecuta una vez.',
  },
  {
    subject: 'algoritmos', topic: 'Arreglos', level: 2, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `int[] v = {4, 8, 15};
System.out.println(v[1] + v.length);`,
    options: ['11', '9', '12', 'Error de compilación'],
    correct: 0,
    explanation: 'v[1] vale 8 (las posiciones empiezan en 0) y v.length vale 3. Entonces 8 + 3 = 11.',
  },
  {
    subject: 'algoritmos', topic: 'Búsqueda y orden', level: 3, type: 'choice',
    prompt: '¿Cuál es la complejidad aproximada del ordenamiento burbuja (bubble sort) en el peor caso?',
    options: ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'],
    correct: 2,
    explanation: 'Recorre la lista casi completa una vez por cada elemento, así que el trabajo crece con el cuadrado de n.',
  },

  /* ───────── POO (ampliación) ───────── */
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Cómo se llaman las acciones que puede realizar un objeto, definidas en su clase?',
    options: ['Atributos', 'Métodos', 'Paquetes', 'Variables globales'],
    correct: 1,
    explanation: 'Los atributos guardan el estado del objeto y los métodos definen lo que puede hacer.',
  },
  {
    subject: 'poo', topic: 'Herencia', level: 2, type: 'predict',
    prompt: '¿Qué imprime este programa?',
    code: `class Vehiculo {
    String describir() { return "Vehículo"; }
}
class Moto extends Vehiculo { }

Moto m = new Moto();
System.out.println(m.describir());`,
    options: ['Vehículo', 'Moto', 'null', 'Error de compilación: Moto no define describir'],
    correct: 0,
    explanation: 'Moto hereda describir() de Vehiculo, así que puede usarlo aunque no lo escriba.',
  },
  {
    subject: 'poo', topic: 'Interfaces', level: 3, type: 'bug',
    prompt: '¿Qué problema tiene este código?',
    code: `interface Volador {
    void volar();
}

class Pajaro implements Volador {
    // sin métodos
}`,
    options: [
      'Pajaro no implementa volar(), que la interfaz obliga a definir',
      'Las interfaces no pueden tener métodos',
      'implements solo se usa con clases abstractas',
      'Falta un constructor',
    ],
    correct: 0,
    explanation: 'Una clase que implementa una interfaz debe definir todos sus métodos (o declararse abstracta).',
  },

  /* ───────── PROGRAMACIÓN ESTRUCTURADA DE DATOS ───────── */
  {
    subject: 'estructurada', topic: 'Funciones', level: 1, type: 'choice',
    prompt: '¿Para qué sirve dividir un programa en funciones?',
    options: [
      'Para reutilizar código y organizarlo en partes más simples',
      'Para que el programa siempre corra más rápido',
      'Para no tener que usar variables',
      'Para evitar compilar el programa',
    ],
    correct: 0,
    explanation: 'Las funciones agrupan una tarea con nombre propio: se reutilizan, se prueban por separado y el programa se lee mejor.',
  },
  {
    subject: 'estructurada', topic: 'Arreglos', level: 1, type: 'choice',
    prompt: '¿Qué es un arreglo (array)?',
    options: [
      'Una colección de elementos del mismo tipo, accesibles por su posición',
      'Una función que ordena datos',
      'Un tipo que guarda un único valor',
      'Un bucle que recorre datos',
    ],
    correct: 0,
    explanation: 'Un arreglo guarda varios valores del mismo tipo y se accede a cada uno con su índice.',
  },
  {
    subject: 'estructurada', topic: 'Arreglos', level: 1, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `int[] notas = {7, 9, 4};
System.out.println(notas[0]);`,
    options: ['7', '9', '4', 'Error de compilación'],
    correct: 0,
    explanation: 'Las posiciones empiezan en 0: notas[0] es el primer elemento, o sea 7.',
  },
  {
    subject: 'estructurada', topic: 'Registros', level: 1, type: 'choice',
    prompt: '¿Qué permite hacer un registro (o struct)?',
    options: [
      'Agrupar datos de distinto tipo bajo un mismo nombre, como nombre, edad y nota de un alumno',
      'Repetir instrucciones varias veces',
      'Guardar únicamente números',
      'Ejecutar funciones en paralelo',
    ],
    correct: 0,
    explanation: 'Un registro junta campos relacionados de tipos distintos en una sola unidad de datos.',
  },
  {
    subject: 'estructurada', topic: 'Funciones', level: 2, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `static int duplicar(int x) {
    return x * 2;
}

int a = 5;
duplicar(a);
System.out.println(a);`,
    options: ['10', '5', '0', 'Error de compilación'],
    correct: 1,
    explanation: 'La función recibe una copia de a y devuelve el doble, pero el resultado no se guarda en ningún lado. La variable a sigue valiendo 5.',
  },
  {
    subject: 'estructurada', topic: 'Arreglos', level: 2, type: 'bug',
    prompt: '¿Qué problema tiene este código?',
    code: `int[] v = new int[3];
v[3] = 10;`,
    options: [
      'El índice 3 está fuera de rango: un arreglo de 3 elementos tiene las posiciones 0, 1 y 2',
      'Falta inicializar el arreglo con valores',
      'int no puede guardarse en un arreglo',
      'Los arreglos deben tener al menos 4 elementos',
    ],
    correct: 0,
    explanation: 'Acceder a una posición inexistente provoca un error en ejecución (ArrayIndexOutOfBounds).',
  },
  {
    subject: 'estructurada', topic: 'Pilas y colas', level: 2, type: 'choice',
    prompt: '¿Qué estructura funciona con el principio LIFO: el último en entrar es el primero en salir?',
    options: ['Cola', 'Pila', 'Registro', 'Matriz'],
    correct: 1,
    explanation: 'En una pila se apila y desapila siempre por el mismo extremo, como una pila de platos.',
  },
  {
    subject: 'estructurada', topic: 'Funciones', level: 2, type: 'bug',
    prompt: '¿Qué problema tiene esta función?',
    code: `static int sumar(int a, int b) {
    int resultado = a + b;
}`,
    options: [
      'Declara que devuelve un int pero no tiene return',
      'No se pueden declarar variables dentro de una función',
      'int no puede ser el tipo de retorno',
      'a y b deberían ser variables globales',
    ],
    correct: 0,
    explanation: 'Una función con tipo de retorno debe devolver un valor en todos sus caminos: falta return resultado;.',
  },
  {
    subject: 'estructurada', topic: 'Arreglos', level: 3, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `int[][] m = { {1, 2, 3}, {4, 5, 6} };
System.out.println(m[1][2] + m[0][0]);`,
    options: ['7', '8', '6', 'Error de compilación'],
    correct: 0,
    explanation: 'm[1][2] es el tercer elemento de la segunda fila (6) y m[0][0] el primero de la primera fila (1). 6 + 1 = 7.',
  },
  {
    subject: 'estructurada', topic: 'Listas', level: 3, type: 'choice',
    prompt: '¿Qué ventaja tiene una lista enlazada frente a un arreglo?',
    options: [
      'Insertar o eliminar en el medio no obliga a mover todos los elementos',
      'Acceder a la posición i siempre es más rápido',
      'Usa siempre menos memoria',
      'No necesita referencias entre elementos',
    ],
    correct: 0,
    explanation: 'En una lista enlazada alcanza con reacomodar referencias. A cambio, llegar a la posición i exige recorrer la lista.',
  },
  {
    subject: 'estructurada', topic: 'Pilas y colas', level: 3, type: 'predict',
    prompt: '¿Qué imprime este pseudocódigo?',
    code: `Cola c = nuevaCola();
c.encolar(1);
c.encolar(2);
c.encolar(3);
c.desencolar();
imprimir(c.frente());`,
    options: ['1', '2', '3', 'La cola queda vacía y no imprime nada'],
    correct: 1,
    explanation: 'Una cola es FIFO: desencolar saca el 1, el primero en entrar. Entonces el nuevo frente es el 2.',
  },
  {
    subject: 'estructurada', topic: 'Pilas y colas', level: 3, type: 'choice',
    prompt: '¿Qué estructura conviene para verificar que los paréntesis de una expresión estén balanceados?',
    options: ['Una pila', 'Una cola', 'Un registro', 'Una matriz'],
    correct: 0,
    explanation: 'Cada paréntesis que abre se apila y cada uno que cierra desapila el último abierto: es justo el comportamiento LIFO.',
  },

  /* ───────── INFORMÁTICA 1 Y 2 ───────── */
  {
    subject: 'informatica', topic: 'Hardware', level: 1, type: 'choice',
    prompt: '¿Qué componente ejecuta las instrucciones de los programas?',
    options: ['CPU (procesador)', 'Disco rígido', 'Fuente de alimentación', 'Placa de red'],
    correct: 0,
    explanation: 'La CPU busca, interpreta y ejecuta las instrucciones. El disco guarda datos y la fuente alimenta el equipo.',
  },
  {
    subject: 'informatica', topic: 'Sistemas operativos', level: 1, type: 'choice',
    prompt: '¿Cuál es una función principal de un sistema operativo?',
    options: [
      'Administrar los recursos del equipo (memoria, procesador, archivos) y permitir ejecutar programas',
      'Diseñar páginas web',
      'Fabricar los componentes físicos',
      'Reemplazar al procesador',
    ],
    correct: 0,
    explanation: 'El sistema operativo es la capa que reparte los recursos y sirve de puente entre los programas y el hardware.',
  },
  {
    subject: 'informatica', topic: 'Sistemas numéricos', level: 1, type: 'choice',
    prompt: '¿Con qué sistema numérico trabajan internamente las computadoras?',
    options: ['Decimal', 'Binario', 'Romano', 'Fraccionario'],
    correct: 1,
    explanation: 'Los circuitos distinguen dos estados (encendido y apagado), que se representan con 1 y 0: sistema binario.',
  },
  {
    subject: 'informatica', topic: 'Software', level: 1, type: 'choice',
    prompt: '¿Cuál de estas opciones es un lenguaje de programación?',
    options: ['Java', 'HTTP', 'JPEG', 'Windows'],
    correct: 0,
    explanation: 'HTTP es un protocolo, JPEG un formato de imagen y Windows un sistema operativo.',
  },
  {
    subject: 'informatica', topic: 'Sistemas numéricos', level: 2, type: 'choice',
    prompt: '¿Cuánto vale 1011 (binario) expresado en decimal?',
    options: ['11', '13', '10', '9'],
    correct: 0,
    explanation: 'De derecha a izquierda: 1×1 + 1×2 + 0×4 + 1×8 = 11.',
  },
  {
    subject: 'informatica', topic: 'Redes', level: 2, type: 'choice',
    prompt: '¿Para qué sirve una dirección IP?',
    options: [
      'Para identificar a un dispositivo dentro de una red',
      'Para cifrar los archivos del disco',
      'Para medir la velocidad del procesador',
      'Para guardar el nombre de usuario',
    ],
    correct: 0,
    explanation: 'La IP es la dirección que permite que los paquetes de datos lleguen al dispositivo correcto.',
  },
  {
    subject: 'informatica', topic: 'Bases de datos', level: 2, type: 'predict',
    prompt: '¿Qué devuelve esta consulta SQL?',
    code: `SELECT nombre FROM alumnos WHERE edad > 20;`,
    options: [
      'Los nombres de los alumnos mayores de 20 años',
      'Todos los datos de todos los alumnos',
      'La cantidad de alumnos',
      'Un error, porque falta ORDER BY',
    ],
    correct: 0,
    explanation: 'SELECT elige la columna nombre y WHERE filtra solo las filas donde edad es mayor que 20.',
  },
  {
    subject: 'informatica', topic: 'Sistemas operativos', level: 2, type: 'choice',
    prompt: '¿Qué diferencia hay entre un programa y un proceso?',
    options: [
      'Un programa es el código guardado y un proceso es ese programa en ejecución',
      'Son exactamente lo mismo',
      'Un proceso es siempre un archivo en disco',
      'Un programa solo existe en la memoria RAM',
    ],
    correct: 0,
    explanation: 'El mismo programa puede ejecutarse varias veces a la vez, y cada ejecución es un proceso distinto.',
  },
  {
    subject: 'informatica', topic: 'Hardware', level: 3, type: 'choice',
    prompt: '¿Qué ventaja principal tiene la memoria caché?',
    options: [
      'Guarda datos usados con frecuencia para que el procesador acceda más rápido que a la RAM',
      'Almacena archivos de forma permanente',
      'Aumenta el espacio disponible en el disco',
      'Reduce el consumo de la pantalla',
    ],
    correct: 0,
    explanation: 'La caché es muy rápida y pequeña: evita que el procesador espere a la memoria principal.',
  },
  {
    subject: 'informatica', topic: 'Bases de datos', level: 3, type: 'choice',
    prompt: '¿Para qué sirve una clave primaria en una tabla?',
    options: [
      'Para identificar de forma única cada registro',
      'Para cifrar los datos',
      'Para ordenar siempre la tabla alfabéticamente',
      'Para conectar la tabla con Internet',
    ],
    correct: 0,
    explanation: 'La clave primaria no se repite ni puede ser nula, y permite que otras tablas hagan referencia a cada fila.',
  },
  {
    subject: 'informatica', topic: 'Redes', level: 3, type: 'choice',
    prompt: '¿Qué protocolo se usa para navegar páginas web de forma cifrada?',
    options: ['HTTPS', 'FTP', 'SMTP', 'DHCP'],
    correct: 0,
    explanation: 'HTTPS es HTTP sobre una conexión cifrada. FTP transfiere archivos, SMTP envía correo y DHCP asigna direcciones IP.',
  },
  {
    subject: 'informatica', topic: 'Sistemas numéricos', level: 3, type: 'choice',
    prompt: '¿Cómo se escribe el número decimal 13 en binario?',
    options: ['1101', '1011', '1110', '1001'],
    correct: 0,
    explanation: '13 = 8 + 4 + 1, es decir 1×8 + 1×4 + 0×2 + 1×1, que se escribe 1101.',
  },

  /* ───────── ARQUITECTURA DEL SOFTWARE ───────── */
  {
    subject: 'arquitectura', topic: 'Conceptos de arquitectura', level: 1, type: 'choice',
    prompt: '¿Qué es la arquitectura de software?',
    options: [
      'La estructura de alto nivel de un sistema: sus componentes y cómo se relacionan',
      'El diseño de la interfaz gráfica únicamente',
      'El código de una sola función',
      'La documentación del hardware',
    ],
    correct: 0,
    explanation: 'La arquitectura define las decisiones grandes: qué partes tiene el sistema y cómo se comunican entre sí.',
  },
  {
    subject: 'arquitectura', topic: 'Capas', level: 1, type: 'choice',
    prompt: 'En una arquitectura en capas, ¿qué responsabilidad tiene la capa de presentación?',
    options: [
      'Mostrar información al usuario y recibir sus acciones',
      'Guardar los datos en disco',
      'Aplicar las reglas de negocio internas',
      'Compilar el sistema',
    ],
    correct: 0,
    explanation: 'La presentación se ocupa de la interfaz. Las reglas viven en la capa de negocio y el almacenamiento en la de datos.',
  },
  {
    subject: 'arquitectura', topic: 'MVC', level: 1, type: 'choice',
    prompt: 'En el patrón MVC, ¿qué representa el Modelo?',
    options: [
      'Los datos y las reglas de negocio',
      'La pantalla que ve el usuario',
      'El componente que recibe las peticiones y decide qué hacer',
      'Únicamente la base de datos',
    ],
    correct: 0,
    explanation: 'La Vista muestra, el Controlador coordina y el Modelo contiene los datos y la lógica del dominio.',
  },
  {
    subject: 'arquitectura', topic: 'Calidad', level: 1, type: 'choice',
    prompt: '¿Cuál de estos es un requisito no funcional?',
    options: [
      'El sistema debe responder en menos de 2 segundos',
      'El usuario puede registrarse con su email',
      'El sistema permite exportar un informe',
      'El docente puede cargar notas',
    ],
    correct: 0,
    explanation: 'Los requisitos no funcionales describen cómo debe comportarse el sistema (rendimiento, seguridad, disponibilidad), no qué funciones ofrece.',
  },
  {
    subject: 'arquitectura', topic: 'Acoplamiento y cohesión', level: 2, type: 'choice',
    prompt: '¿Qué busca un buen diseño en cuanto a acoplamiento y cohesión?',
    options: [
      'Bajo acoplamiento y alta cohesión',
      'Alto acoplamiento y baja cohesión',
      'Alto acoplamiento y alta cohesión',
      'Ninguna de las dos importa',
    ],
    correct: 0,
    explanation: 'Módulos poco dependientes entre sí (bajo acoplamiento) y con responsabilidades bien enfocadas (alta cohesión) son más fáciles de cambiar.',
  },
  {
    subject: 'arquitectura', topic: 'Principios SOLID', level: 2, type: 'choice',
    prompt: 'El principio de responsabilidad única (SRP) dice que una clase debe...',
    options: [
      'Tener una sola razón para cambiar',
      'Tener un solo método',
      'Heredar de una sola clase',
      'Usarse una sola vez',
    ],
    correct: 0,
    explanation: 'Si una clase mezcla varias responsabilidades, cualquier cambio en una puede romper las otras.',
  },
  {
    subject: 'arquitectura', topic: 'Principios SOLID', level: 2, type: 'bug',
    prompt: '¿Qué problema de diseño muestra esta clase?',
    code: `class Pedido {
    void confirmar() {
        // valida los datos, calcula el total, guarda en la base,
        // envía el email al cliente y genera el PDF de la factura
    }
}`,
    options: [
      'Hace demasiadas cosas: viola la responsabilidad única y es difícil de mantener y probar',
      'Los métodos no pueden tener comentarios',
      'Falta herencia obligatoriamente',
      'confirmar debería ser siempre private',
    ],
    correct: 0,
    explanation: 'Conviene separar validación, cálculo, persistencia, correo y facturación en componentes distintos.',
  },
  {
    subject: 'arquitectura', topic: 'Capas', level: 2, type: 'choice',
    prompt: '¿Qué ventaja ofrece separar un sistema en capas?',
    options: [
      'Se puede cambiar una capa (por ejemplo la base de datos) afectando poco a las demás',
      'El sistema siempre es más rápido',
      'No hace falta probar el código',
      'Se elimina la necesidad de documentar',
    ],
    correct: 0,
    explanation: 'Cada capa solo conoce a la de al lado, lo que reduce el impacto de los cambios.',
  },
  {
    subject: 'arquitectura', topic: 'Patrones de diseño', level: 3, type: 'choice',
    prompt: '¿Qué garantiza el patrón Singleton?',
    options: [
      'Que una clase tenga una única instancia y un punto de acceso global a ella',
      'Que una clase pueda tener muchas instancias iguales',
      'Que un objeto se cree copiando a otro',
      'Que dos clases incompatibles puedan trabajar juntas',
    ],
    correct: 0,
    explanation: 'Singleton controla que exista una sola instancia, por ejemplo la conexión a la base de datos. Copiar objetos es Prototype y compatibilizar clases es Adapter.',
  },
  {
    subject: 'arquitectura', topic: 'Patrones de diseño', level: 3, type: 'choice',
    prompt: 'Querés que un objeto avise automáticamente a otros cuando cambia su estado. ¿Qué patrón corresponde?',
    options: ['Observer', 'Singleton', 'Adapter', 'Decorator'],
    correct: 0,
    explanation: 'En Observer los interesados se suscriben y reciben una notificación cada vez que el objeto observado cambia.',
  },
  {
    subject: 'arquitectura', topic: 'Principios SOLID', level: 3, type: 'choice',
    prompt: 'El principio de inversión de dependencias (DIP) propone que...',
    options: [
      'Los módulos de alto nivel dependan de abstracciones y no de implementaciones concretas',
      'Las clases hijas puedan reemplazar a sus padres sin romper el programa',
      'Una clase esté abierta a la extensión y cerrada a la modificación',
      'Las interfaces sean pequeñas y específicas',
    ],
    correct: 0,
    explanation: 'Depender de interfaces permite cambiar la implementación sin tocar el código que la usa. Las otras opciones describen LSP, OCP e ISP.',
  },
  {
    subject: 'arquitectura', topic: 'Estilos arquitectónicos', level: 3, type: 'choice',
    prompt: '¿Cuál es un desafío típico de los microservicios frente a un monolito?',
    options: [
      'Mayor complejidad operativa: comunicación entre servicios, despliegues y monitoreo',
      'No se puede escalar cada parte por separado',
      'Todo el sistema debe usar el mismo lenguaje',
      'Un solo fallo siempre detiene todo el sistema',
    ],
    correct: 0,
    explanation: 'Los microservicios permiten escalar y desplegar por separado, pero a cambio hay que coordinar muchos servicios que se hablan por red.',
  },

  /* ───────── POO: AMPLIACIÓN (41 preguntas nuevas) ───────── */

  {
    subject: 'poo', topic: 'Conceptos básicos', level: 1, type: 'choice',
    prompt: '¿Qué es la Programación Orientada a Objetos (POO)?',
    options: [
      'Un paradigma que organiza el software en objetos que combinan datos y comportamiento',
      'Un lenguaje de programación específico',
      'Una técnica para escribir código sin funciones',
      'Un método para optimizar bases de datos relacionales',
    ],
    correct: 0,
    explanation: 'La POO es un paradigma de diseño donde el software se modela a base de objetos que interactúan entre sí.',
  },
  {
    subject: 'poo', topic: 'Conceptos básicos', level: 1, type: 'choice',
    prompt: '¿Cuáles son los cuatro pilares fundamentales de la POO?',
    options: [
      'Encapsulamiento, Abstracción, Herencia y Polimorfismo',
      'Variables, Bucles, Condicionales y Funciones',
      'HTML, CSS, JavaScript y SQL',
      'Compilación, Interpretación, Ejecución y Depuración',
    ],
    correct: 0,
    explanation: 'Estos cuatro conceptos son la base teórica y práctica sobre la que se construye cualquier sistema orientado a objetos.',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Qué es un objeto en el contexto de la POO?',
    options: [
      'El plano o molde de un programa',
      'Una instancia concreta de una clase con estado y comportamiento',
      'Una función que no devuelve valores',
      'Un archivo de configuración del sistema',
    ],
    correct: 1,
    explanation: 'El objeto es la entidad viva en memoria, creada a partir del molde (la clase), con valores reales en sus atributos.',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Qué es una clase?',
    options: [
      'Un molde o plantilla que define los atributos y métodos de los objetos',
      'Un objeto ya creado y almacenado en la memoria RAM',
      'Una variable global accesible desde todo el programa',
      'Un tipo de dato primitivo como int o char',
    ],
    correct: 0,
    explanation: 'La clase es la definición abstracta; el objeto es la materialización de esa definición.',
  },
  {
    subject: 'poo', topic: 'Encapsulamiento', level: 1, type: 'choice',
    prompt: '¿Qué es el encapsulamiento?',
    options: [
      'Heredar características de otra clase',
      'Crear múltiples métodos con el mismo nombre',
      'Ocultar los detalles internos de un objeto y exponer solo lo necesario',
      'Dividir el código en archivos separados por carpeta',
    ],
    correct: 2,
    explanation: 'El encapsulamiento protege el estado del objeto obligando a interactuar con él solo a través de métodos públicos controlados.',
  },
  {
    subject: 'poo', topic: 'Abstracción', level: 1, type: 'choice',
    prompt: '¿Qué es la abstracción en POO?',
    options: [
      'Representar las características esenciales de un objeto, ignorando los detalles irrelevantes',
      'Ocultar métodos privados de otras clases',
      'Crear copias exactas de un objeto en memoria',
      'Ejecutar código en segundo plano sin bloquear la interfaz',
    ],
    correct: 0,
    explanation: 'La abstracción nos permite enfocarnos en QUÉ hace un objeto, no en CÓMO lo hace internamente.',
  },
  {
    subject: 'poo', topic: 'Herencia', level: 1, type: 'choice',
    prompt: '¿Qué es la herencia?',
    options: [
      'La capacidad de un objeto de tomar muchas formas',
      'Un mecanismo donde una clase adquiere los atributos y métodos de otra',
      'La unión de dos objetos en una sola instancia',
      'La eliminación de una clase base del sistema',
    ],
    correct: 1,
    explanation: 'La herencia permite reutilizar código y establecer jerarquías "es un" (ej. un Perro es un Animal).',
  },
  {
    subject: 'poo', topic: 'Polimorfismo', level: 2, type: 'choice',
    prompt: '¿Qué es el polimorfismo?',
    options: [
      'La capacidad de diferentes objetos de responder al mismo mensaje de distintas maneras',
      'La creación de múltiples constructores en una sola clase',
      'La división de una clase en dos subclases',
      'La imposibilidad de modificar una clase una vez compilada',
    ],
    correct: 0,
    explanation: 'El polimorfismo permite tratar objetos de distintas clases derivadas como si fueran de la clase base, ejecutando su propia versión del método.',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Qué es un método en POO?',
    options: [
      'Una variable de instancia',
      'Un tipo de dato primitivo',
      'Un comentario en el código',
      'Una función definida dentro de una clase que describe el comportamiento de sus objetos',
    ],
    correct: 3,
    explanation: 'Los métodos son las acciones o comportamientos que el objeto puede realizar.',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Qué es un atributo en POO?',
    options: [
      'Una variable que representa el estado o las características de un objeto',
      'Una función que modifica el estado interno',
      'Una clase que hereda de otra',
      'Un bloque de código que se ejecuta al iniciar el programa',
    ],
    correct: 0,
    explanation: 'Los atributos (o campos) guardan los datos que definen el estado actual del objeto.',
  },
  {
    subject: 'poo', topic: 'Interfaces', level: 2, type: 'choice',
    prompt: '¿Qué es una interfaz en POO?',
    options: [
      'Una clase que no puede ser instanciada',
      'Un contrato que define un conjunto de métodos que una clase debe implementar',
      'Un método privado de acceso restringido',
      'Una variable estática compartida por todas las instancias',
    ],
    correct: 1,
    explanation: 'La interfaz no tiene implementación (o es mínima), solo firma. Obliga a las clases que la usan a cumplir ese contrato.',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 2, type: 'choice',
    prompt: '¿Qué es una relación de asociación?',
    options: [
      'Una relación estructural donde un objeto conoce a otro y puede interactuar con él',
      'Una relación donde un objeto es parte de otro y no puede existir sin él',
      'Una relación de herencia directa',
      'Una relación de dependencia temporal de uso',
    ],
    correct: 0,
    explanation: 'Es una relación "conoce a" o "se comunica con", sin implicar necesariamente propiedad o ciclo de vida compartido.',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 2, type: 'choice',
    prompt: '¿Qué es una relación de agregación?',
    options: [
      'Una relación "es un" de herencia',
      'Una relación donde la parte muere obligatoriamente con el todo',
      'Una relación "tiene un" donde la parte puede existir independientemente del todo',
      'Una relación de dependencia de uso temporal',
    ],
    correct: 2,
    explanation: 'Ejemplo: un Departamento tiene Profesores. Si el departamento se disuelve, los profesores siguen existiendo.',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 2, type: 'choice',
    prompt: '¿Qué es una relación de composición?',
    options: [
      'Una relación "tiene un" fuerte donde la parte no puede existir sin el todo',
      'Una relación donde los objetos son totalmente independientes',
      'Una relación de herencia múltiple',
      'Una relación de implementación de interfaz',
    ],
    correct: 0,
    explanation: 'Ejemplo: un Auto tiene un Motor. Si el auto se destruye, el motor (como parte de ese auto) también deja de existir.',
  },
  {
    subject: 'poo', topic: 'Abstracción', level: 2, type: 'choice',
    prompt: '¿Qué es una clase abstracta?',
    options: [
      'Una clase con todos sus métodos privados',
      'Una clase que no puede ser instanciada directamente y puede contener métodos abstractos',
      'Una interfaz con implementaciones completas',
      'Una clase final (sealed) que no permite herencia',
    ],
    correct: 1,
    explanation: 'Sirve como base para otras clases, proporcionando una implementación parcial que las clases hijas deben completar.',
  },
  {
    subject: 'poo', topic: 'Abstracción', level: 2, type: 'choice',
    prompt: '¿Qué es un método abstracto?',
    options: [
      'Un método declarado sin implementación, que debe ser sobrescrito por las clases hijas',
      'Un método privado de utilidad interna',
      'Un método estático que no usa variables de instancia',
      'Un constructor sin parámetros',
    ],
    correct: 0,
    explanation: 'Define la firma (nombre y parámetros) pero delega la lógica concreta a quien herede la clase.',
  },
  {
    subject: 'poo', topic: 'Constructores', level: 1, type: 'choice',
    prompt: '¿Qué es un constructor?',
    options: [
      'Un método que destruye el objeto',
      'Una función que devuelve un valor booleano',
      'Un bloque de código estático',
      'Un método especial que se ejecuta al crear una instancia para inicializar su estado',
    ],
    correct: 3,
    explanation: 'Se llama automáticamente con `new` y asegura que el objeto comience en un estado válido.',
  },
  {
    subject: 'poo', topic: 'Polimorfismo', level: 2, type: 'choice',
    prompt: '¿Qué es sobrecarga de métodos (overloading)?',
    options: [
      'Tener múltiples métodos con el mismo nombre pero diferentes parámetros en la misma clase',
      'Redefinir un método de la clase padre en la clase hija',
      'Llamar a un método recursivamente hasta agotar la memoria',
      'Sobreescribir un método estático de una interfaz',
    ],
    correct: 0,
    explanation: 'Es polimorfismo en tiempo de compilación. El compilador decide qué método llamar según los argumentos enviados.',
  },
  {
    subject: 'poo', topic: 'Polimorfismo', level: 2, type: 'choice',
    prompt: '¿Qué es anulación de métodos (overriding)?',
    options: [
      'Crear un método con el mismo nombre pero distintos parámetros',
      'Eliminar un método heredado de la clase padre',
      'Redefinir en una clase hija un método que ya existe en la clase padre, con la misma firma',
      'Hacer un método público en la clase hija si era privado en el padre',
    ],
    correct: 2,
    explanation: 'Permite que la clase hija proporcione su propia implementación específica de un comportamiento heredado.',
  },
  {
    subject: 'poo', topic: 'Conceptos básicos', level: 2, type: 'choice',
    prompt: '¿Qué es el modelado orientado a objetos?',
    options: [
      'El proceso de diseñar un sistema representando sus entidades como objetos con sus relaciones',
      'Escribir código directamente en el editor sin diseño previo',
      'Crear diagramas de flujo de datos exclusivamente relacionales',
      'Optimizar consultas SQL para mejorar el rendimiento',
    ],
    correct: 0,
    explanation: 'Es la fase de diseño donde se identifican clases, atributos, métodos y relaciones antes de programar.',
  },
  {
    subject: 'poo', topic: 'Patrones de diseño', level: 3, type: 'choice',
    prompt: '¿Para qué se usa el patrón Singleton?',
    options: [
      'Para crear múltiples instancias de una clase rápidamente',
      'Para garantizar que una clase tenga una única instancia y proporcionar un punto de acceso global a ella',
      'Para heredar de múltiples clases simultáneamente',
      'Para ocultar la implementación de una interfaz compleja',
    ],
    correct: 1,
    explanation: 'Es útil para recursos compartidos como conexiones a base de datos o configuraciones globales.',
  },
  {
    subject: 'poo', topic: 'Herencia', level: 3, type: 'choice',
    prompt: '¿Cómo se simula la Herencia Múltiple en lenguajes como Java o C#?',
    options: [
      'Implementando múltiples interfaces y usando composición',
      'Usando la palabra clave `extends` con varias clases separadas por comas',
      'No existe ninguna forma de simularla en absoluto',
      'Creando variables globales en todas las clases del proyecto',
    ],
    correct: 0,
    explanation: 'Estos lenguajes restringen la herencia de clase a una sola, pero se logra un comportamiento similar combinando contratos (interfaces) y tener-un (composición).',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 2, type: 'choice',
    prompt: '¿Qué permite la Composición?',
    options: [
      'Heredar todos los métodos y atributos de una clase padre',
      'Crear objetos sin necesidad de definir constructores',
      'Eliminar la necesidad de usar interfaces en el proyecto',
      'Construir objetos complejos combinando objetos más simples, favoreciendo "tener un" sobre "ser un"',
    ],
    correct: 3,
    explanation: 'La composición es más flexible que la herencia, ya que permite cambiar el comportamiento en tiempo de ejecución.',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 3, type: 'choice',
    prompt: '¿Cuál es la diferencia principal entre Composición y Agregación?',
    options: [
      'En la composición la parte no puede existir sin el todo; en la agregación, la parte sí puede existir independientemente',
      'No hay diferencia, son sinónimos exactos en UML',
      'La agregación es una relación más fuerte que la composición',
      'La composición solo se puede usar con interfaces, no con clases',
    ],
    correct: 0,
    explanation: 'La composición implica una dependencia de ciclo de vida fuerte (el todo destruye a la parte), la agregación es una relación más débil.',
  },
  {
    subject: 'poo', topic: 'Abstracción', level: 2, type: 'choice',
    prompt: 'En un texto de requisitos, ¿cómo se identifican las principales Abstracciones (clases)?',
    options: [
      'Buscando los sustantivos que representan entidades del dominio',
      'Buscando los verbos que indican acciones',
      'Buscando los adjetivos calificativos',
      'Buscando los signos de puntuación',
    ],
    correct: 0,
    explanation: 'Los sustantivos suelen convertirse en clases o atributos, mientras que los verbos suelen convertirse en métodos.',
  },
  {
    subject: 'poo', topic: 'Modularidad', level: 2, type: 'choice',
    prompt: 'En POO, un módulo es una unidad independiente... ¿qué módulos no pueden faltar en cualquier proyecto bien estructurado?',
    options: [
      'Módulos de presentación, lógica de negocio y acceso a datos',
      'Solo el módulo de base de datos',
      'Solo el módulo de interfaz gráfica',
      'Módulos de código máquina compilado',
    ],
    correct: 0,
    explanation: 'Esta separación (como en MVC o Clean Architecture) asegura que el código sea mantenible y escalable.',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 2, type: 'choice',
    prompt: '¿Qué es la Cardinalidad en las relaciones entre clases?',
    options: [
      'El tamaño en bytes que ocupa un objeto en memoria',
      'La cantidad total de métodos en una clase',
      'El número de instancias de una clase que pueden relacionarse con una instancia de otra clase',
      'El número total de clases en un proyecto',
    ],
    correct: 2,
    explanation: 'Se expresa como 1:1, 1:N o M:N, indicando cuántos objetos de un lado se vinculan con cuántos del otro.',
  },
  {
    subject: 'poo', topic: 'Polimorfismo', level: 2, type: 'predict',
    prompt: '¿Qué imprime este código?',
    code: `class Base {
    public void mostrar() { System.out.println("Base"); }
}
class Derivada extends Base {
    @Override
    public void mostrar() { System.out.println("Derivada"); }
}
Base obj = new Derivada();
obj.mostrar();`,
    options: ['Derivada', 'Base', 'Error de compilación', 'null'],
    correct: 0,
    explanation: 'Gracias al polimorfismo dinámico, se ejecuta la versión sobrescrita (override) del método en la clase Derivada, aunque la variable sea de tipo Base.',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Cuáles son las tres cosas fundamentales que debe tener un objeto?',
    options: [
      'Identidad, Estado (atributos) y Comportamiento (métodos)',
      'Nombre, Dirección y Teléfono',
      'Clase, Paquete y Módulo',
      'Público, Privado y Protegido',
    ],
    correct: 0,
    explanation: 'Identidad (lo distingue de otros), Estado (sus datos actuales) y Comportamiento (lo que puede hacer).',
  },
  {
    subject: 'poo', topic: 'Clases y objetos', level: 1, type: 'choice',
    prompt: '¿Cuál es la diferencia entre una clase y un objeto instancia de la misma clase?',
    options: [
      'Son exactamente lo mismo, solo cambia el nombre',
      'La clase es el molde o definición; el objeto es la instancia concreta en memoria con valores reales',
      'El objeto es el molde y la clase es la instancia',
      'La clase ocupa memoria dinámica y el objeto no ocupa memoria',
    ],
    correct: 1,
    explanation: 'La clase es el concepto abstracto (ej. "Auto"); el objeto es la entidad real (ej. "el Ford Focus rojo de Juan").',
  },
  {
    subject: 'poo', topic: 'Relaciones entre clases', level: 2, type: 'choice',
    prompt: '¿Qué es una relación de Uso (Dependencia)?',
    options: [
      'Una relación temporal donde un objeto utiliza a otro para cumplir una tarea, sin poseerlo',
      'Una relación de herencia permanente',
      'Una relación de composición fuerte',
      'Una relación de implementación de interfaz',
    ],
    correct: 0,
    explanation: 'Es la relación más débil. Ejemplo: un método recibe un objeto como parámetro, lo usa y lo libera.',
  },
  {
    subject: 'poo', topic: 'Polimorfismo', level: 2, type: 'choice',
    prompt: '¿Es lo mismo Sobrecarga que Polimorfismo? Explique.',
    options: [
      'Sí, son exactamente lo mismo en todos los contextos',
      'La sobrecarga es dinámica y el polimorfismo es estático',
      'No. La sobrecarga es un tipo de polimorfismo estático (mismo nombre, distintos parámetros), pero el polimorfismo también incluye el dinámico (sobreescritura)',
      'La sobrecarga solo aplica a constructores, no a métodos',
    ],
    correct: 2,
    explanation: 'La sobrecarga resuelve el método en compilación; el polimorfismo por anulación (overriding) lo resuelve en tiempo de ejecución.',
  },
  {
    subject: 'poo', topic: 'Manejo de excepciones', level: 2, type: 'predict',
    prompt: '¿Qué imprime este código al manejar una excepción?',
    code: `try {
    int x = 10 / 0;
} catch (ArithmeticException e) {
    System.out.println("Error matemático");
} finally {
    System.out.println("Fin del bloque");
}`,
    options: ['Error matemático\\nFin del bloque', 'Solo Error matemático', 'Solo Fin del bloque', 'El programa se detiene sin imprimir nada'],
    correct: 0,
    explanation: 'El bloque catch atrapa la excepción de división por cero. El bloque finally siempre se ejecuta, haya o no excepción.',
  },
  {
    subject: 'poo', topic: 'Gestión de memoria', level: 3, type: 'choice',
    prompt: '¿Para qué usamos Dispose y Finalize? ¿Cuáles son sus diferencias?',
    options: [
      'Dispose libera recursos no manejados de forma determinista (llamado explícitamente); Finalize es un destructor no determinista llamado por el Garbage Collector',
      'Son lo mismo, solo cambian de nombre según el lenguaje de programación',
      'Dispose es para liberar memoria RAM y Finalize para liberar espacio en disco',
      'Finalize se llama siempre antes que Dispose de forma obligatoria',
    ],
    correct: 0,
    explanation: 'Dispose se invoca manualmente para liberar recursos inmediatamente. Finalize es ejecutado por el GC en un momento indeterminado y es más costoso.',
  },
  {
    subject: 'poo', topic: 'Interfaces', level: 2, type: 'choice',
    prompt: '¿A qué llamamos "El Contrato de un Objeto"?',
    options: [
      'Al archivo de licencia del software',
      'A la interfaz o conjunto de métodos públicos que promete implementar, definiendo cómo se puede interactuar con él',
      'A los comentarios en el código fuente',
      'A los atributos privados de la clase',
    ],
    correct: 1,
    explanation: 'El contrato garantiza que el objeto responderá a ciertos mensajes (métodos) de una manera esperada.',
  },
  {
    subject: 'poo', topic: 'Constructores', level: 3, type: 'predict',
    prompt: '¿Qué sucede al intentar compilar este código?',
    code: `class Base {
    public Base(String nombre) { }
}
class Derivada extends Base {
    public Derivada() { }
}`,
    options: ['Error de compilación: la clase Derivada debe llamar al constructor de Base', 'Se ejecuta correctamente', 'Error en tiempo de ejecución', 'Se imprime "null"'],
    correct: 0,
    explanation: 'Si la clase base no tiene un constructor sin parámetros, la clase derivada debe llamar explícitamente a `super(nombre)` o `base(nombre)` en su constructor.',
  },
  {
    subject: 'poo', topic: 'Conceptos básicos', level: 2, type: 'choice',
    prompt: '¿La abstracción y el encapsulamiento se complementan? Explique.',
    options: [
      'Sí. La abstracción decide QUÉ información mostrar (el modelo), y el encapsulamiento decide CÓMO ocultar los detalles internos de esa implementación',
      'No, son conceptos opuestos y mutuamente excluyentes',
      'Solo el encapsulamiento es relevante en POO moderna',
      'La abstracción es para bases de datos y el encapsulamiento para redes',
    ],
    correct: 0,
    explanation: 'Ambos trabajan juntos: la abstracción simplifica la realidad modelando solo lo esencial, y el encapsulamiento protege esa implementación interna.',
  },
  {
    subject: 'poo', topic: 'Modularidad', level: 1, type: 'choice',
    prompt: '¿Para qué me sirve modularizar el Código?',
    options: [
      'Para hacer que el código sea más largo y complejo',
      'Para evitar el uso de funciones y métodos',
      'Para obligar a usar un solo archivo en el proyecto',
      'Para organizar el sistema en partes independientes, facilitando el mantenimiento, la reutilización y el trabajo en equipo',
    ],
    correct: 3,
    explanation: 'La modularidad reduce la complejidad al dividir un problema grande en subproblemas manejables y aislados.',
  },
  {
    subject: 'poo', topic: 'Constructores', level: 2, type: 'choice',
    prompt: '¿Cuáles son las tareas que realizan el Constructor y el Destructor?',
    options: [
      'El constructor inicializa el estado del objeto al crearse; el destructor libera recursos antes de que el objeto sea eliminado de la memoria',
      'Ambos crean nuevas instancias de la clase',
      'El constructor borra datos y el destructor los crea',
      'Ninguno de los dos tiene una tarea específica en lenguajes modernos',
    ],
    correct: 0,
    explanation: 'El constructor prepara el objeto para su uso, y el destructor (o método de limpieza) asegura que no queden recursos colgados (archivos, conexiones).',
  },
  {
    subject: 'poo', topic: 'Conceptos básicos', level: 2, type: 'choice',
    prompt: '¿Cuáles son los Roles de los objetos en Programación Orientada a Objetos?',
    options: [
      'Pueden actuar como entidades (datos), controladores (lógica) o límites (interfaz con el exterior)',
      'Solo pueden ser variables de texto',
      'Solo pueden ser funciones matemáticas',
      'No tienen roles definidos, son intercambiables',
    ],
    correct: 0,
    explanation: 'Esta clasificación (Entity, Control, Boundary) es fundamental en patrones como MVC o análisis robusto.',
  },
  {
    subject: 'poo', topic: 'Modelado', level: 2, type: 'choice',
    prompt: '¿A qué se refiere "El lenguaje del Dominio del problema"?',
    options: [
      'A los términos y conceptos específicos del negocio o área que el software intenta resolver, usados para nombrar clases y métodos',
      'Al lenguaje de programación utilizado (Java, C#, Python, etc.)',
      'Al idioma del sistema operativo donde se ejecuta',
      'Al código máquina binario que entiende el procesador',
    ],
    correct: 0,
    explanation: 'Usar el lenguaje del dominio (como en DDD) hace que el código sea más legible y se alinee directamente con las reglas del negocio.',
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