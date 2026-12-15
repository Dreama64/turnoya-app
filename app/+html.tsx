import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// Solo se usa en la versión web: define el <head> de la página (título, descripción, colores).
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="es-CL">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <title>TurnoYa · Farmacias de turno, urgencias, veterinarias y bencina</title>
        <meta
          name="description"
          content="Farmacias de turno, urgencias, veterinarias 24 horas y precios de bencina en la Región de O'Higgins y la Región Metropolitana. Datos oficiales de MINSAL y CNE."
        />
        <meta name="theme-color" content="#0B1120" />
        <meta property="og:title" content="TurnoYa · Lo esencial cerca tuyo, a cualquier hora" />
        <meta
          property="og:description"
          content="Farmacias de turno, urgencias, veterinarias y precios de bencina en O'Higgins y la RM."
        />
        <meta property="og:type" content="website" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: 'html,body{background-color:#060A14;}' }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
