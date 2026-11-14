---
name: cinematic-bgm-composer
description: >-
  Specialized skill for composing long-form, non-repetitive 32-bar (512-step) Web Audio API
  soundtracks inspired by blockbuster film scores, tailored to each level's visual palette,
  environment, and emotional atmosphere.
---

# 🎬 Cinematic BGM Composer (Web Audio API)

Guía metodológica para componer bandas sonoras cinematográficas completas en Web Audio API sin bucles cortos ni sonidos chillones de 8 bits, adaptadas al ambiente y paleta de colores de cada escenario.

---

## 1. 🚫 Reglas Anti-Bucle Corto
- **Duración mínima obligatoria:** Usar ciclos completos de **32 compases (512 pasos)** (`const s = step % 512;`, o `384` pasos en valses 3/4 de 32 compases). Nunca reciclar patrones de 4 u 8 compases.
- **Control independiente por tema:** En `applySongArrangement()`, omitir las transposiciones globales automáticas (`+5`/`+7` semitonos) para los temas con estructura propia de 32 compases, evitando choques armónicos.
- **Arquitectura en 5 Fases Cinematográficas:**
  1. **Fase 1 (Compases 0–3) — Intro Atmosférica:** Establece el paisaje sonoro (lluvia digital, campanas de hielo, arpa, piano solo o metales lejanos) sin batería pesada.
  2. **Fase 2 (Compases 4–11) — Tema Principal (Verso):** Entra la base rítmica (breakbeat, marcha, vals o synthwave) junto con la melodía principal reconocible.
  3. **Fase 3 (Compases 12–19) — Sección B / Acción o Contraste:** Cambio de intensidad, línea de bajo protagonista, *brass stabs* sincopados o variación armónica (ej. transición de escena tranquila a persecución).
  4. **Fase 4 (Compases 20–27) — Gran Clímax Orquestal:** El tema principal regresa en octavas altas con acordes completos de piano, cuerdas en capas y percusión a máxima potencia.
  5. **Fase 5 (Compases 28–31) — Puente / Descompresión:** Tensión dramática o caída ambiental que enlaza de forma orgánica con el compás 0.

---

## 2. 🎨 Diseño por Ambiente y Color (No solo por temática literal)
Al elegir la película taquillera de referencia, analizar primero `js/stage_themes.js` (`wallColor`, `platform`, `ladder`, `style`):
- **Tonos oscuros/cibernéticos/marinos (`#050f1a`, neón, cian):** *The Matrix* (big beat + cuerdas), *TRON: Legacy* (synthwave analógico).
- **Hielo / Nieve / Cristal (`#030b14`, `#80deea`, `#00e5ff`):** *Frozen* (campanas cristalinas, piano glaciar, estribillo orquestal liberador).
- **Fuego / Dragón / Lava (`#140500`, `#d84315`, `#ffab00`):** *Cómo Entrenar a tu Dragón* (vuelo épico celta-orquestal).
- **Mármol negro y oro (`#0d0d12`, `#d4af37`):** *James Bond 007* (espionaje de lujo, progresión cromática, metales big band).
- **Madera cálida / Especias / Aventura (`#120804`, `#d35400`):** *Indiana Jones* (marcha heroica de aventura).
- **Bambú / Oro / Rojo (`#051208`, `#43a047`, `#ffd700`):** *Kung Fu Panda* (flauta pentatónica + percusión taiko).
- **Selva / Tierra / Hueso (`#120b08`, `#795548`):** *Jurassic Park* (trompas majestuosas y cuerdas emotivas).
- **Azul verdoso oceánico (`#021214`, `#00796b`):** *Piratas del Caribe* (ritmo galopante 6/8 y metales heroicos).
- **Carmesí / Oro Imperial (`#12020a`, `#ad1457`, `#ffd700`):** *Avengers* / *Star Wars* (himno orquestal final).

---

## 3. 🎹 Paleta de Síntesis Orgánica y Cinematográfica
Evitar ondas cuadradas crudas en bucle. Combinar los instrumentos de `SoundManager`:
- **`playPianoNote` / `playPianoChord`:** Cuerpo `triangle` + armónicos `sine` + filtro `lowpass` dinámico de tabla armónica. Ideal para intros, armonías y refuerzo melódico.
- **`playMatrixStrings`:** 3 osciladores (`sawtooth` ligeramente desafinados + `triangle`) con ataque suave (`0.05s`) y barrido de filtro para cuerdas cinematográficas densas.
- **`playMatrixBass`:** Bajo dual `sawtooth` + `square` con modo `acid = true` (filtro resonante Q = 5.5) para acción electrónica o modo cálido para soporte orquestal.
- **`play16BitBrassStabs` / `playFluteTone` / `playBellPluck`:** Metales en bloque, flautas/maderas expresivas y campanas cristalinas.
- **Reglas de afinación estricta (cero choques tonales):**
  - Nunca forzar tríadas mayores (`[f, f*1.25, f*1.5]`) sobre notas individuales de melodía; usar octava/unísono (`[f, f*0.5]`).
  - Nunca transponer acordes de *stabs* a la quinta (`* 1.5`) sobre la armonía base; usar el acorde real en octava superior (`* 2`).
  - Mantener las líneas de bajo (*walking* y *spy*) estrictamente dentro de las notas del acorde del compás (`currChord`), evitando terceras menores o segundas menores fijas sobre acordes mayores.
- **Pulso Arcade desde el Compás 0:** Mantener una percusión ligera y rítmica incluso en la Intro (compases 0–3) para conservar la energía jugable del arcade.
