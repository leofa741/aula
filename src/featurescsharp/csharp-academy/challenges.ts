import type { CsChallenge } from './types';

const CUENTA = `using System;

public class CuentaBancaria
{
    private decimal saldo;

    public decimal Saldo
    {
        get { return saldo; }
    }

    public CuentaBancaria(decimal saldoInicial)
    {
        if (saldoInicial < 0)
        {
            throw new ArgumentException("El saldo inicial no puede ser negativo.");
        }
        saldo = saldoInicial;
    }

    public void Depositar(decimal monto)
    {
        if (monto <= 0)
        {
            throw new ArgumentException("El monto debe ser mayor a cero.");
        }
        saldo += monto;
    }

    public void Retirar(decimal monto)
    {
        if (monto <= 0)
        {
            throw new ArgumentException("El monto debe ser mayor a cero.");
        }
        if (monto > saldo)
        {
            throw new InvalidOperationException("Saldo insuficiente.");
        }
        saldo -= monto;
    }
}
`;

const EMPLEADOS = `public class Empleado
{
    public string Nombre { get; }
    public decimal SueldoBase { get; }

    public Empleado(string nombre, decimal sueldoBase)
    {
        Nombre = nombre;
        SueldoBase = sueldoBase;
    }

    public virtual decimal CalcularSueldo()
    {
        return SueldoBase;
    }
}

public class Gerente : Empleado
{
    public decimal Bonus { get; }

    public Gerente(string nombre, decimal sueldoBase, decimal bonus) : base(nombre, sueldoBase)
    {
        Bonus = bonus;
    }

    public override decimal CalcularSueldo()
    {
        return base.CalcularSueldo() + Bonus;
    }
}

public class Vendedor : Empleado
{
    public decimal Comision { get; }

    public Vendedor(string nombre, decimal sueldoBase, decimal comision) : base(nombre, sueldoBase)
    {
        Comision = comision;
    }

    public override decimal CalcularSueldo()
    {
        return base.CalcularSueldo() + Comision;
    }
}
`;

const FIGURAS = `using System;

public interface IFigura
{
    double CalcularArea();
}

public class Circulo : IFigura
{
    private readonly double radio;

    public Circulo(double radio)
    {
        this.radio = radio;
    }

    public double CalcularArea()
    {
        return Math.PI * radio * radio;
    }
}

public class Rectangulo : IFigura
{
    private readonly double ancho;
    private readonly double alto;

    public Rectangulo(double ancho, double alto)
    {
        this.ancho = ancho;
        this.alto = alto;
    }

    public double CalcularArea()
    {
        return ancho * alto;
    }
}
`;

const ZOO = `using System;
using System.Collections.Generic;

public abstract class Animal
{
    public abstract string HacerSonido();
}

public class Perro : Animal
{
    public override string HacerSonido()
    {
        return "Guau";
    }
}

public class Gato : Animal
{
    public override string HacerSonido()
    {
        return "Miau";
    }
}

public class Zoologico
{
    private readonly List<Animal> animales = new List<Animal>();

    public void Agregar(Animal animal)
    {
        animales.Add(animal);
    }

    public void MostrarSonidos()
    {
        foreach (Animal animal in animales)
        {
            Console.WriteLine(animal.HacerSonido());
        }
    }
}
`;

const PEDIDO = `public class Pedido
{
    private decimal total;
    private string estado = "nuevo";

    public void AgregarProducto(decimal precio)
    {
        total = total + precio;
    }

    public void Cerrar()
    {
        estado = "cerrado";
    }
}
`;

export const CS_CHALLENGES: CsChallenge[] = [
  {
    id: 'encapsulamiento', level: 1, topic: 'Encapsulamiento', title: 'Cuenta bancaria',
    story: 'Un banco necesita la clase CuentaBancaria. Guarda un saldo de dinero. Al crearla se indica el saldo inicial, que no puede ser negativo. Se puede Depositar(monto) y Retirar(monto): ninguno acepta montos menores o iguales a cero, y no se puede retirar más de lo que hay. Desde afuera el saldo solo se puede CONSULTAR (propiedad Saldo), nunca modificar directamente.',
    mustHave: ['Clase CuentaBancaria', 'Saldo privado + propiedad Saldo de solo lectura', 'Constructor con saldo inicial', 'Depositar(decimal monto)', 'Retirar(decimal monto)'],
    learn: ['Qué es el encapsulamiento y por qué se esconden los datos', 'Campos private + propiedades de solo lectura', 'Validar en el constructor y en los métodos con excepciones', 'Por qué el dinero usa decimal y no double'],
    theory: [
      { title: '¿Qué es el encapsulamiento?', text: 'Es esconder los datos de un objeto (campos private) y permitir cambiarlos solo mediante métodos que controlan que el cambio sea válido. Así el objeto protege su propio estado: es imposible dejarlo en una situación absurda (como un saldo negativo).', example: 'private decimal saldo;   // nadie de afuera lo toca\npublic void Depositar(decimal monto) { ... } // la única forma de cambiarlo' },
      { title: 'Propiedades en C#', text: 'Una propiedad se usa como un campo (cuenta.Saldo) pero por dentro ejecuta código. Con solo "get" es de solo lectura: se puede consultar pero no asignar. En C# se prefieren a los métodos getSaldo() de Java.', example: 'public decimal Saldo\n{\n    get { return saldo; }\n}\n// uso: var s = cuenta.Saldo;   // cuenta.Saldo = 5;  ← no compila' },
      { title: 'Validar con excepciones', text: 'Si un dato recibido es inválido, el método lanza una excepción en lugar de seguir. Así el error se nota al instante y el objeto no queda a medias.', example: 'if (monto <= 0)\n{\n    throw new ArgumentException("El monto debe ser mayor a cero.");\n}' },
    ],
    starter: `using System;

public class CuentaBancaria
{
    // TODO: guardá el saldo de forma privada

    // TODO: propiedad Saldo de solo lectura

    // TODO: constructor que reciba el saldo inicial

    // TODO: método Depositar

    // TODO: método Retirar
}
`,
    solution: CUENTA,
    solutionNotes: [
      '"saldo" es private: solo los métodos de la clase pueden cambiarlo.',
      'La propiedad Saldo tiene solo get: se puede leer, pero cuenta.Saldo = 100 no compila.',
      'Constructor, Depositar y Retirar validan ANTES de modificar el saldo; si algo está mal lanzan una excepción.',
      'Se usa decimal porque float/double tienen errores de redondeo que en dinero no se toleran.',
    ],
    hints: ['Un campo private se declara así: private decimal saldo;', 'Para consultar sin permitir cambios: una propiedad que solo tiene "get".', 'En Retirar necesitás DOS controles: monto inválido y saldo insuficiente. Cada uno con su "if" y su throw.'],
    lesson: 'El encapsulamiento hace que el objeto sea el único responsable de mantener su estado válido. Quien usa CuentaBancaria no necesita (ni puede) romper sus reglas.',
  },
  {
    id: 'herencia', level: 2, topic: 'Herencia', title: 'Empleados de una empresa',
    story: 'Una empresa tiene Empleado, con Nombre y SueldoBase, y un método CalcularSueldo() que devuelve el sueldo base. Hay dos tipos de empleado especiales: el Gerente, que cobra además un Bonus fijo, y el Vendedor, que cobra además una Comision. Gerente y Vendedor SON empleados: no repitas Nombre ni SueldoBase y reutilizá el cálculo del padre.',
    mustHave: ['Clase Empleado (Nombre, SueldoBase, CalcularSueldo virtual)', 'Clase Gerente : Empleado con Bonus', 'Clase Vendedor : Empleado con Comision', 'Constructores con : base(...)', 'override de CalcularSueldo'],
    learn: ['Relación "es un" y la sintaxis : Padre', 'virtual / override: quién decide qué se puede redefinir', 'Constructores en cadena con base(...)', 'Reutilizar código del padre con base.Metodo()'],
    theory: [
      { title: 'Herencia = relación "es un"', text: 'Gerente ES UN Empleado, entonces hereda todo lo suyo (Nombre, SueldoBase, CalcularSueldo) y solo agrega lo que lo distingue. Si no se puede decir "X es un Y", probablemente no corresponde heredar.', example: 'public class Gerente : Empleado\n{\n    public decimal Bonus { get; }\n}' },
      { title: 'virtual y override', text: 'En C# un método NO se puede redefinir salvo que el padre lo permita con "virtual". La hija lo redefine con "override". Si falta alguno de los dos, no compila.', example: '// padre\npublic virtual decimal CalcularSueldo() { ... }\n// hija\npublic override decimal CalcularSueldo() { ... }' },
      { title: 'Constructores y base(...)', text: 'Para construir un Gerente primero hay que construir la parte de Empleado. Eso se hace desde el constructor de la hija con ": base(...)", pasándole los datos que el padre necesita.', example: 'public Gerente(string nombre, decimal sueldoBase, decimal bonus)\n    : base(nombre, sueldoBase)\n{\n    Bonus = bonus;\n}' },
    ],
    starter: `// Escribí las tres clases: Empleado, Gerente y Vendedor.

public class Empleado
{
    // TODO
}
`,
    solution: EMPLEADOS,
    solutionNotes: [
      'Empleado marca CalcularSueldo como virtual: autoriza a las hijas a redefinirlo.',
      'Gerente y Vendedor no declaran Nombre ni SueldoBase: los heredan. Solo agregan Bonus y Comision.',
      'Cada constructor hijo pasa los datos comunes al padre con : base(nombre, sueldoBase).',
      'override + base.CalcularSueldo() reutiliza el cálculo del padre y solo suma lo propio.',
    ],
    hints: ['public class Gerente : Empleado — los dos puntos significan "hereda de".', 'Si el padre solo tiene un constructor con parámetros, cada hija necesita un constructor que lo llame con : base(...).', 'En el override podés escribir: return base.CalcularSueldo() + Bonus;'],
    lesson: 'La herencia evita repetir código: lo común vive en el padre y las hijas solo agregan o cambian lo que las distingue.',
  },
  {
    id: 'interfaces', level: 3, topic: 'Interfaces', title: 'Figuras geométricas',
    story: 'Un programa de dibujo trabaja con figuras. Toda figura debe poder calcular su área. Definí la interfaz IFigura con el método CalcularArea() que devuelve un double. Luego creá Circulo (con su radio) y Rectangulo (con ancho y alto) que implementen IFigura. El círculo debe usar Math.PI.',
    mustHave: ['Interfaz IFigura con CalcularArea()', 'Clase Circulo : IFigura (radio)', 'Clase Rectangulo : IFigura (ancho, alto)', 'Método CalcularArea público en cada clase'],
    learn: ['Qué es una interfaz: un contrato sin código', 'Cómo una clase declara que implementa una interfaz', 'Por qué los métodos implementados deben ser public', 'Programar contra la interfaz, no contra las clases'],
    theory: [
      { title: 'Una interfaz es un contrato', text: 'Dice QUÉ se puede hacer, no CÓMO. Quien la implementa se compromete a tener todos sus métodos, cada uno con su propia lógica. Por convención el nombre empieza con I.', example: 'public interface IFigura\n{\n    double CalcularArea();   // solo la firma, sin cuerpo\n}' },
      { title: 'Implementar la interfaz', text: 'La clase lo declara con dos puntos y escribe todos los métodos del contrato, public y con la misma firma. Si falta uno, no compila.', example: 'public class Circulo : IFigura\n{\n    public double CalcularArea() { ... }\n}' },
      { title: 'Programar contra la interfaz', text: 'Una variable del tipo de la interfaz puede guardar cualquier objeto que la implemente. El código que la usa no necesita saber qué figura concreta es.', example: 'IFigura f = new Circulo(2);\nIFigura g = new Rectangulo(3, 4);\nConsole.WriteLine(f.CalcularArea());' },
    ],
    starter: `using System;

// TODO: interfaz IFigura

// TODO: clase Circulo

// TODO: clase Rectangulo
`,
    solution: FIGURAS,
    solutionNotes: [
      'La interfaz solo tiene la firma de CalcularArea: no dice cómo se calcula.',
      'Cada clase declara ": IFigura" y escribe su propio CalcularArea, con public.',
      'Los datos (radio, ancho, alto) son private readonly: se asignan una sola vez en el constructor.',
      'Math.PI evita escribir 3.14 a mano: es más preciso y no se repite.',
    ],
    hints: ['public interface IFigura { double CalcularArea(); } — sin llaves de cuerpo y con punto y coma.', 'public class Circulo : IFigura — y dentro tiene que existir public double CalcularArea().', 'En el constructor usá this.radio = radio; para distinguir el campo del parámetro.'],
    lesson: 'Con una interfaz, el código que usa figuras no depende de ninguna figura concreta: mañana podés agregar Triangulo sin tocar nada de lo existente.',
  },
  {
    id: 'polimorfismo', level: 4, topic: 'Polimorfismo', title: 'Zoológico',
    story: 'Un zoológico tiene animales. Todos hacen un sonido, pero cada uno el suyo. Creá la clase abstracta Animal con el método abstracto HacerSonido() que devuelve string. Perro devuelve "Guau" y Gato devuelve "Miau". La clase Zoologico guarda una List<Animal>, tiene Agregar(Animal) y MostrarSonidos(), que recorre con foreach e imprime el sonido de cada animal con Console.WriteLine. Zoologico NO debe conocer a Perro ni a Gato.',
    mustHave: ['Animal abstracta con HacerSonido() abstracto', 'Perro y Gato con override', 'Zoologico con List<Animal>', 'Agregar(Animal) y MostrarSonidos() con foreach', 'Sin if ni "is" que pregunten el tipo'],
    learn: ['Clases y métodos abstractos', 'Polimorfismo: el mismo mensaje, distintas respuestas', 'Por qué NO hay que preguntar "de qué tipo es"', 'Agregar un animal nuevo sin modificar Zoologico'],
    theory: [
      { title: 'Clase abstracta', text: 'Representa una idea general que no se puede instanciar (new Animal() no compila). Puede declarar métodos abstractos: sin cuerpo, obligando a cada hija a implementarlos con override.', example: 'public abstract class Animal\n{\n    public abstract string HacerSonido();\n}' },
      { title: 'Polimorfismo', text: 'Una variable de tipo Animal puede contener un Perro o un Gato. Al llamar animal.HacerSonido(), C# ejecuta la versión del objeto real. Quien llama no necesita saber cuál es.', example: 'Animal a = new Perro();\nConsole.WriteLine(a.HacerSonido()); // "Guau"' },
      { title: 'El anti-patrón: preguntar el tipo', text: 'Escribir "if (animal is Perro) … else if (animal is Gato) …" rompe el polimorfismo: cada animal nuevo obliga a modificar esa decisión. Dejá que cada objeto sepa qué hacer.', example: '// ❌ MAL\nif (animal is Perro) Console.WriteLine("Guau");\n// ✅ BIEN\nConsole.WriteLine(animal.HacerSonido());' },
    ],
    starter: `using System;
using System.Collections.Generic;

// TODO: clase abstracta Animal

// TODO: clase Perro

// TODO: clase Gato

// TODO: clase Zoologico
`,
    solution: ZOO,
    solutionNotes: [
      'Animal es abstract: no existe "un animal cualquiera", y obliga a las hijas a implementar HacerSonido.',
      'Perro y Gato usan override: cada una da su propia respuesta al mismo mensaje.',
      'Zoologico trabaja solo con Animal (List<Animal>): nunca menciona Perro ni Gato.',
      'Si mañana agregás Vaca, no modificás Zoologico: es el beneficio central del polimorfismo.',
    ],
    hints: ['public abstract string HacerSonido(); — termina en punto y coma y no tiene cuerpo.', 'Si la lista es List<Animal>, puede guardar Perro, Gato y cualquier hija futura.', 'Dentro del foreach solo necesitás animal.HacerSonido(); no hace falta ningún if.'],
    lesson: 'Polimorfismo es confiar en que cada objeto sabe hacer lo suyo. El código que los usa queda corto, sin ifs y cerrado a modificaciones.',
  },
  {
    id: 'refactor', level: 5, topic: 'Buenas prácticas', title: 'Arreglá este código',
    story: 'Un compañero escribió la clase de un pedido, pero rompió varias buenas prácticas de C# (encapsulamiento y convenciones de nombres). Corregí el código sin cambiar lo que hace: la clase debe llamarse Pedido, nada puede quedar público salvo los métodos, y los nombres tienen que respetar las convenciones.',
    mustHave: ['Clase Pedido (PascalCase)', 'Campos privados', 'Métodos públicos en PascalCase', 'Sin errores ni avisos'],
    learn: ['Reconocer malas prácticas en código ajeno', 'Convenciones de nombres de C#', 'Refactorizar sin cambiar el comportamiento'],
    theory: [
      { title: 'Convenciones de nombres en C#', text: 'Clases, métodos y propiedades: PascalCase (AgregarProducto). Campos privados y parámetros: camelCase (total, precio). Interfaces: I + PascalCase (IFigura). Sin guiones bajos entre palabras.', example: 'public class Pedido { private decimal total; public void AgregarProducto(decimal precio) { } }' },
      { title: 'Refactorizar', text: 'Es mejorar el diseño del código sin cambiar su resultado. Se hace en pasos chicos: arreglar un problema, revisar, y seguir.', example: '// antes: public decimal total;\n// después: private decimal total;' },
    ],
    starter: `public class pedido
{
    public decimal total;
    public string estado = "nuevo";

    public void agregar_producto(decimal precio)
    {
        total = total + precio;
    }

    public void cerrar()
    {
        estado = "cerrado";
    }
}
`,
    solution: PEDIDO,
    solutionNotes: [
      'La clase pasó a PascalCase: Pedido.',
      'total y estado ahora son private: solo los métodos de Pedido pueden cambiarlos.',
      'agregar_producto pasó a AgregarProducto y cerrar a Cerrar, según la convención.',
      'El comportamiento es idéntico; solo mejoró el diseño. Eso es refactorizar.',
    ],
    hints: ['Hay dos campos públicos: ¿quién debería poder modificarlos?', 'Los nombres con guion bajo no se usan en C#.', 'No se te olvide cambiar también la primera letra de la clase.'],
    lesson: 'Un código ordenado se lee, se prueba y se mantiene mejor. Estas convenciones son las que esperan en cualquier equipo y en cualquier examen de C#.',
  },
  {
    id: 'libre', level: 6, topic: 'Modo libre', title: 'Mi propio enunciado',
    story: 'Escribí el código de tu propio ejercicio o de un enunciado que te hayan dado. La plataforma revisa que el código esté bien formado y aplique buenas prácticas de C#: llaves balanceadas, herencia e interfaces bien implementadas, encapsulamiento y nombres. No puede saber si hace lo que pide TU enunciado, pero sí si está bien construido.',
    mustHave: ['Al menos una clase', 'Sin errores de estructura'],
    learn: ['Practicar con cualquier enunciado', 'Detectar errores de compilación típicos antes de ejecutar'],
    theory: [],
    starter: `public class MiClase
{
    // Escribí tu código acá
}
`,
    solution: '', solutionNotes: [],
    hints: ['Probá con un enunciado de tu cursada y revisá los avisos.'],
    lesson: 'Revisar tu propio código con estas reglas antes de entregarlo evita los errores más comunes de los exámenes.',
  },
];

export const getCsChallenge = (id: string) => CS_CHALLENGES.find((c) => c.id === id);
