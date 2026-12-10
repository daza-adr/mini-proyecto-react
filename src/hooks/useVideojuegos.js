import { useEffect, useState } from 'react';
import astroBotImage from '../assets/game-worlds/astro-bot.jpg';
import demonsSoulsImage from '../assets/game-worlds/demons-souls.jpg';
import gta6Image from '../assets/game-worlds/gta-vi.jpg';
import ratchetImage from '../assets/game-worlds/ratchet-rift-apart.png';
import returnalImage from '../assets/game-worlds/returnal.png';
import riseOfTheRoninImage from '../assets/game-worlds/rise-of-the-ronin.jpg';
import spiderMan2Image from '../assets/game-worlds/spiderman-2.jpg';
import stellarBladeImage from '../assets/game-worlds/stellar-blade.jpg';

const fallbackGames = [
  {
    name: 'Astro Bot',
    genre: 'Plataformas · Aventura',
    year: 2024,
    copies: 'Sin cifra pública incluida',
    description: 'Acompaña a Astro en una aventura de plataformas por mundos llenos de secretos.',
    image: astroBotImage,
    referencePrice: 299900,
    storePrice: 229900,
  },
  {
    name: "Demon's Souls",
    genre: 'Acción · RPG',
    year: 2020,
    copies: 'Sin cifra pública incluida',
    description: 'Un desafiante remake de acción y rol ambientado en el reino de Boletaria.',
    image: demonsSoulsImage,
    referencePrice: 299900,
    storePrice: 219900,
  },
  {
    name: 'Ratchet & Clank: Rift Apart',
    genre: 'Acción · Plataformas',
    year: 2021,
    copies: 'Más de 1,1 millones',
    salesAsOf: 'Cifra reportada en 2021',
    description: 'Ratchet y Clank viajan entre dimensiones en una aventura de acción y plataformas.',
    image: ratchetImage,
    referencePrice: 279900,
    storePrice: 199900,
  },
  {
    name: 'Returnal',
    genre: 'Acción · Ciencia ficción',
    year: 2021,
    copies: 'Sin cifra pública incluida',
    description: 'Una astronauta queda atrapada en un planeta cambiante y revive un ciclo de supervivencia.',
    image: returnalImage,
    referencePrice: 279900,
    storePrice: 189900,
  },
  {
    name: "Marvel's Spider-Man 2",
    genre: 'Acción · Aventura',
    year: 2023,
    copies: 'Más de 11 millones',
    salesAsOf: 'Cifra reportada en 2024',
    description: 'Peter Parker y Miles Morales protegen Nueva York frente a nuevas amenazas.',
    image: spiderMan2Image,
    referencePrice: 299900,
    storePrice: 239900,
  },
  {
    name: 'Stellar Blade',
    genre: 'Acción · Ciencia ficción',
    year: 2024,
    copies: 'Más de 3 millones',
    salesAsOf: 'Cifra reportada en 2025',
    description: 'Eve lucha por recuperar la Tierra en una aventura de acción de ciencia ficción.',
    image: stellarBladeImage,
    referencePrice: 299900,
    storePrice: 229900,
  },
  {
    name: 'Rise of the Ronin',
    genre: 'Acción · RPG',
    year: 2024,
    copies: 'Sin cifra pública incluida',
    description: 'Un RPG de acción ambientado en Japón durante los últimos años del periodo Edo.',
    image: riseOfTheRoninImage,
    referencePrice: 299900,
    storePrice: 219900,
  },
  {
    name: 'Grand Theft Auto VI (GTA 6)',
    genre: 'Acción · Mundo abierto',
    year: 2026,
    copies: 'Sin cifra pública incluida',
    description: 'Jason y Lucia se abren camino en Leonida, un estado de mundo abierto inspirado en Florida.',
    image: gta6Image,
    referencePrice: 399900,
    storePrice: 349900,
    platformLabel: 'PS5 · También disponible en Xbox Series X|S',
    isMultiplatform: true,
    officialUrl: 'https://www.rockstargames.com/VI',
  },
];

export const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const localGameImages = {
  'asset:astro-bot': astroBotImage,
  'asset:demons-souls': demonsSoulsImage,
  'asset:ratchet-rift-apart': ratchetImage,
  'asset:returnal': returnalImage,
  'asset:spiderman-2': spiderMan2Image,
  'asset:stellar-blade': stellarBladeImage,
  'asset:rise-of-the-ronin': riseOfTheRoninImage,
  'asset:gta-vi': gta6Image,
};

function mapApiGame(game) {
  return {
    id: game.id,
    name: game.nombre,
    platformLabel: game.plataforma,
    isMultiplatform: game.plataforma.toLowerCase().includes('xbox'),
    genre: game.genero,
    year: game.anio,
    copies: game.copias || 'Sin cifra pública incluida',
    salesAsOf: game.ventas_fecha,
    description: game.descripcion,
    image: localGameImages[game.imagen_url] || game.imagen_url,
    referencePrice: game.precio_referencia,
    storePrice: game.precio_tienda,
    officialUrl: game.url_oficial,
  };
}

export default function useVideojuegos() {
  const [games, setGames] = useState(fallbackGames);
  const [catalogError, setCatalogError] = useState(null);

  useEffect(() => {
    let isCurrent = true;

    fetch(`${apiUrl}/videojuegos`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(typeof result.detail === 'string'
            ? result.detail
            : 'No se pudo cargar el catálogo.');
        }
        return result;
      })
      .then((result) => {
        if (!isCurrent) return;
        setGames(result.map(mapApiGame));
        setCatalogError(null);
      })
      .catch((error) => {
        if (isCurrent) setCatalogError(error.message);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  return { games, catalogError };
}
