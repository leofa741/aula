'use client';

import { NotebookList } from '@/features/case-studio/components/notebook/NotebookList';
import PaymentModal from '@/app/components/premium/PaymentModal';

// Altura de tu nav en píxeles (ajústala hasta que quede justo, ej: 110 o 160)
const NAV_H = '150px';


export default function CuadernosPage() {


  return (
    <>
    <div style={{ height: NAV_H }} />
    <NotebookList
      renderActivate={(plan, close) => (
        <PaymentModal
          moduloId={plan.moduleId}
          moduloNombre="Cuadernos con IA"
          monto={plan.priceArs}
          descripcion="Crea cuadernos con tu enunciado y requisitos y la IA prepara la base de tu proyecto."
          incluye={[
            'Casos de uso, clases, secuencias y modelo de datos generados con IA',
            'Preguntas sobre tus documentos',
            `Cupo de uso para ${plan.windowDays} días (aprox. un semestre)`,
            'Código en C#, Java y TypeScript',
          ]}
          onClose={close}
        />
      )}
    />

    </>
  );
}
