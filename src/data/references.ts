/**
 * Referentiewaarden voor de indicatieve statusbeoordeling.
 * Alle grenzen staan hier samen, zodat ze eenvoudig te onderhouden zijn.
 *
 * VETPERCENTAGE
 *   Bron: ACSM's Guidelines for Exercise Testing and Prescription (10e editie),
 *   "Fitness categories for body composition (% body fat)", op basis van
 *   gegevens van The Cooper Institute. Per leeftijdsgroep de waarde op
 *   percentiel 90, 80, 60 en 40 (lager vetpercentage = hoger percentiel).
 *   De tabel start bij 20 jaar. Vanaf 70 jaar gebruikt de app de groep 60-69.
 *
 * ONDERGRENS ("zeer laag")
 *   Bron: American Council on Exercise (ACE): essentieel vet 2-5 % (man) en 10-13 % (vrouw).
 *
 * BMI
 *   Bron: Wereldgezondheidsorganisatie (WHO), classificatie voor volwassenen.
 *
 * TAILLEOMTREK
 *   Bron: WHO / NICE PH53: verhoogd risico vanaf 94 cm (man) of 80 cm (vrouw),
 *   sterk verhoogd vanaf 102 cm (man) of 88 cm (vrouw).
 */
export type RefSex = 'm' | 'v'
export type Tone = 'good' | 'ok' | 'warn' | 'bad' | 'neutral'

export const BODY_FAT_MIN_AGE = 20

/** [tot en met leeftijd, P90, P80, P60, P40] */
export const BODY_FAT_TABLE: Record<RefSex, [number, number, number, number, number][]> = {
  m: [
    [29, 7.9, 10.5, 14.8, 18.6],
    [39, 12.5, 14.9, 18.4, 21.6],
    [49, 15.0, 17.5, 20.8, 23.5],
    [59, 17.0, 19.4, 22.3, 24.9],
    [200, 18.1, 20.2, 23.0, 25.6],
  ],
  v: [
    [29, 15.1, 16.1, 19.8, 23.5],
    [39, 15.5, 16.5, 21.0, 24.8],
    [49, 16.8, 18.3, 23.7, 27.4],
    [59, 19.1, 20.8, 26.7, 30.0],
    [200, 20.2, 22.0, 27.5, 30.8],
  ],
}

export const ESSENTIAL_FAT: Record<RefSex, number> = { m: 5, v: 13 }

export const BMI_TABLE: { below: number; label: string; tone: Tone }[] = [
  { below: 18.5, label: 'Ondergewicht', tone: 'warn' },
  { below: 25, label: 'Gezond gewicht', tone: 'good' },
  { below: 30, label: 'Overgewicht', tone: 'warn' },
  { below: 35, label: 'Obesitas klasse I', tone: 'bad' },
  { below: 40, label: 'Obesitas klasse II', tone: 'bad' },
  { below: Infinity, label: 'Obesitas klasse III', tone: 'bad' },
]

export const WAIST: Record<RefSex, [number, number]> = { m: [94, 102], v: [80, 88] }

export const SOURCES = [
  { what: 'Vetpercentage', text: 'ACSM’s Guidelines for Exercise Testing and Prescription (10e editie), op basis van gegevens van The Cooper Institute. Ondergrens: American Council on Exercise.' },
  { what: 'BMI', text: 'Wereldgezondheidsorganisatie (WHO), indeling voor volwassenen.' },
  { what: 'Tailleomtrek', text: 'WHO en NICE (richtlijn PH53).' },
]
