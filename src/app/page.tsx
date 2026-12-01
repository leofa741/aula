'use client';

import { FaBookOpen, FaCheckCircle, FaClock, FaGraduationCap, FaHeart, FaUsers } from 'react-icons/fa';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white relative overflow-hidden">
      {/* Efectos de fondo */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-amber-500/5 rounded-full blur-[150px]" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-rose-500/5 rounded-full blur-[120px]" />
      </div>

      {/* HERO SECTION */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center text-center px-6 py-20">
        <div className="relative w-24 h-24 mx-auto mb-8">
          <div className="absolute inset-0 bg-amber-500/10 rounded-full animate-ping duration-[3000ms]" />
          <div className="relative w-24 h-24 bg-slate-900/50 backdrop-blur-md rounded-full border border-amber-500/20 flex items-center justify-center shadow-2xl shadow-amber-900/10">
            <svg className="w-10 h-10 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        <h1 className="text-5xl md:text-7xl font-black uppercase tracking-tight bg-gradient-to-r from-amber-200 via-amber-400 to-rose-300 bg-clip-text text-transparent mb-6">
          A Tu Tiempo
        </h1>
        <p className="text-slate-400 text-lg md:text-xl leading-relaxed max-w-2xl mx-auto font-light mb-8">
          Un espacio de acompañamiento académico donde el foco está en el aprendizaje. <br className="hidden sm:block" />
          Todo llega a su debido momento.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <a href="#condiciones" className="px-8 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-white font-semibold hover:shadow-lg hover:shadow-amber-900/20 transition-all">
            Conocé cómo funciona
          </a>
          <a href="/contact" className="px-8 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-slate-300 hover:bg-slate-800 transition-all">
            Contactanos
          </a>
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div id="condiciones" className="relative z-10 max-w-4xl mx-auto px-6 py-20 space-y-16">
        
        {/* NUESTRA PROPUESTA */}
        <section className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
              <FaHeart className="text-amber-400 text-xl" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white">Nuestra Propuesta</h2>
          </div>
          
          <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800 rounded-2xl p-8 space-y-4">
            <p className="text-slate-300 leading-relaxed text-lg">
              Este espacio fue creado con el propósito de <span className="text-amber-400 font-semibold">acompañar a estudiantes</span> que enfrentan dificultades en el aprendizaje de distintas materias, ya sea para recuperar cursadas, preparar exámenes finales o reforzar contenidos que requieren mayor comprensión.
            </p>
            <p className="text-slate-300 leading-relaxed text-lg">
              El objetivo principal es brindar herramientas, orientación y materiales de práctica que permitan a cada estudiante <span className="text-amber-400 font-semibold">avanzar a su propio ritmo</span>, respetando los diferentes tiempos y formas de aprendizaje.
            </p>
          </div>
        </section>

        {/* ACCESO A LOS CURSOS */}
        <section className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <FaBookOpen className="text-emerald-400 text-xl" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white">Acceso a los Cursos</h2>
          </div>
          
          <div className="bg-gradient-to-br from-emerald-500/5 to-slate-900/50 backdrop-blur-sm border border-emerald-500/20 rounded-2xl p-8">
            <div className="flex items-start gap-4 mb-6">
              <FaCheckCircle className="text-emerald-400 text-2xl flex-shrink-0 mt-1" />
              <p className="text-slate-300 leading-relaxed text-lg">
                Todos los cursos publicados en el sitio, así como sus módulos de contenidos teóricos y prácticos, son de <span className="text-emerald-400 font-bold text-xl">acceso totalmente gratuito</span>.
              </p>
            </div>
            <p className="text-slate-300 leading-relaxed ml-12">
              Los materiales han sido organizados para facilitar el estudio progresivo de los temas más importantes de cada cátedra, promoviendo la práctica constante y la construcción de conocimientos de manera gradual.
            </p>
          </div>
        </section>

        {/* MODALIDAD DE TRABAJO */}
        <section className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
              <FaUsers className="text-violet-400 text-xl" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white">Modalidad de Trabajo</h2>
          </div>
          
          <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800 rounded-2xl p-8 space-y-6">
            <p className="text-slate-300 leading-relaxed text-lg">
              Los estudiantes inscriptos podrán recorrer los diferentes módulos del curso en forma secuencial.
            </p>
            
            <div className="border-l-4 border-violet-500 pl-6 py-2">
              <p className="text-white font-semibold text-lg mb-4">Para avanzar al módulo siguiente será necesario:</p>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <FaCheckCircle className="text-violet-400 mt-1 flex-shrink-0" />
                  <span className="text-slate-300">Completar las actividades y prácticas propuestas.</span>
                </li>
                <li className="flex items-start gap-3">
                  <FaCheckCircle className="text-violet-400 mt-1 flex-shrink-0" />
                  <span className="text-slate-300">Entregar las resoluciones en los espacios indicados dentro del sitio.</span>
                </li>
                <li className="flex items-start gap-3">
                  <FaCheckCircle className="text-violet-400 mt-1 flex-shrink-0" />
                  <span className="text-slate-300">Esperar la corrección y devolución correspondiente.</span>
                </li>
              </ul>
            </div>

            <p className="text-slate-300 leading-relaxed">
              Una vez que las actividades hayan sido aprobadas, se habilitará el siguiente módulo de prácticas, permitiendo continuar con el recorrido formativo.
            </p>

            <div className="bg-violet-500/5 border border-violet-500/20 rounded-xl p-6">
              <p className="text-slate-300 leading-relaxed italic">
                Esta metodología busca favorecer un aprendizaje sólido, asegurando que los contenidos fundamentales hayan sido comprendidos antes de avanzar hacia temas más complejos.
              </p>
            </div>
          </div>
        </section>

        {/* CLASES PERSONALIZADAS */}
        <section className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
              <FaGraduationCap className="text-rose-400 text-xl" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white">Clases Personalizadas</h2>
          </div>
          
          <div className="bg-slate-900/50 backdrop-blur-sm border border-slate-800 rounded-2xl p-8 space-y-4">
            <p className="text-slate-300 leading-relaxed text-lg">
              Si bien todo el material publicado es gratuito, algunos estudiantes pueden necesitar un acompañamiento más cercano para resolver dudas específicas, reforzar conceptos o trabajar dificultades particulares.
            </p>
            <p className="text-slate-300 leading-relaxed text-lg">
              Por ese motivo, quienes lo deseen podrán solicitar <span className="text-rose-400 font-semibold">clases personalizadas e individuales</span> de manera voluntaria.
            </p>
            
            <div className="bg-gradient-to-r from-rose-500/10 to-amber-500/10 border border-rose-500/20 rounded-xl p-6 mt-6">
              <div className="flex items-center gap-4">
                <FaClock className="text-rose-400 text-3xl" />
                <div>
                  <p className="text-white font-bold text-2xl">$15.000 por hora</p>
                  <p className="text-slate-400 text-sm mt-1">Contratación totalmente opcional</p>
                </div>
              </div>
            </div>

            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4">
              <p className="text-emerald-400 text-sm font-medium">
                ✓ El acceso a los cursos, materiales y actividades gratuitas no depende ni requiere la contratación de clases particulares.
              </p>
            </div>
          </div>
        </section>

        {/* COMPROMISO CON EL APRENDIZAJE */}
        <section className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <FaHeart className="text-cyan-400 text-xl" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-white">Compromiso con el Aprendizaje</h2>
          </div>
          
          <div className="bg-gradient-to-br from-cyan-500/5 to-slate-900/50 backdrop-blur-sm border border-cyan-500/20 rounded-2xl p-8 space-y-4">
            <p className="text-slate-300 leading-relaxed text-lg">
              Cada estudiante aprende a un ritmo diferente. Algunas personas requieren más tiempo para comprender determinados conceptos, mientras que otras avanzan con mayor rapidez. Este espacio busca <span className="text-cyan-400 font-semibold">respetar esas diferencias</span>, promoviendo un ambiente de estudio basado en el acompañamiento, la práctica y el esfuerzo personal.
            </p>
            <p className="text-slate-300 leading-relaxed text-lg">
              La finalidad de este sitio es apoyar, guiar y ayudar a comprender los contenidos académicos, brindando recursos que favorezcan el aprendizaje autónomo y el desarrollo de las capacidades necesarias para afrontar con mayor seguridad las evaluaciones y desafíos académicos.
            </p>
            
            <div className="border-t border-cyan-500/20 pt-6 mt-6">
              <p className="text-white text-xl font-semibold text-center italic">
                "Aprender lleva tiempo, práctica y dedicación. <br />
                <span className="text-cyan-400">Nuestro compromiso es acompañarte durante ese proceso."</span>
              </p>
            </div>
          </div>
        </section>

        {/* CTA FINAL */}
        <div className="text-center pt-8">
          <a href="/contact" className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-semibold hover:shadow-lg hover:shadow-amber-900/20 transition-all text-lg">
            ¿Tenés dudas? Contactanos
          </a>
        </div>
      </div>

      {/* FOOTER SIMPLE */}
      <footer className="relative z-10 border-t border-slate-800 py-8 text-center">
        <p className="text-slate-600 text-sm">
          © {new Date().getFullYear()}
           A Tu Tiempo · Acompañamiento académico
        </p>
      </footer>
    </div>
  );
}