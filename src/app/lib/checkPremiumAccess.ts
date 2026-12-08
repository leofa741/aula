import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';

export async function checkPremiumAccess(
  email: string,
  modulo: string
): Promise<boolean> {
  try {
    await connectDB();

    const suscripcion = await SuscripcionPremium.findOne({ email });

    if (!suscripcion || !suscripcion.activa) return false;
    if (new Date() > suscripcion.fechaVencimiento) return false;
    if (!suscripcion.modulos.includes(modulo)) return false;

    return true;
  } catch (error) {
    console.error('Error al verificar acceso premium:', error);
    return false;
  }
}

// Para usar en Server Components
export async function getUserPremiumModulos(email: string): Promise<string[]> {
  try {
    await connectDB();

    const suscripcion = await SuscripcionPremium.findOne({ email });

    if (!suscripcion || !suscripcion.activa) return [];
    if (new Date() > suscripcion.fechaVencimiento) return [];

    return suscripcion.modulos;
  } catch (error) {
    console.error('Error al obtener módulos premium:', error);
    return [];
  }
}