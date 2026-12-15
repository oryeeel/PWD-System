export const disabilityTypes = [
  'Physical Disability',
  'Visual Disability',
  'Hearing Disability',
  'Intellectual Disability',
  'Mental Disability',
  'Psychosocial Disability',
  'Cancer (RA11215)',
  'Rare Disease (RA10747)',
  'Speech and Language Disability',
  'Learning Disability',
  'Multiple Disabilities',
]

export const specificDisabilities = disabilityTypes.filter(type => type !== 'Multiple Disabilities')

const relatedLaws = {
  'Hearing Disability': 'RA 11106 · Filipino Sign Language Act',
  'Mental Disability': 'RA 11036 · Mental Health Act',
  'Psychosocial Disability': 'RA 11036 · Mental Health Act',
  'Cancer (RA11215)': 'RA 11215 · National Integrated Cancer Control Act',
  'Rare Disease (RA10747)': 'RA 10747 · Rare Diseases Act of the Philippines',
  'Learning Disability': 'RA 11650 · Inclusive education for learners with disabilities',
}
const generalLaw = 'RA 7277 · Magna Carta for Persons with Disability (general protection)'

export function disabilityLaw(type) {
  return Object.hasOwn(relatedLaws,type) ? relatedLaws[type] : generalLaw
}

export function disabilityOptionLabel(type) {
  const name = type.replace(/ \(RA\d+\)$/, '')
  const law = disabilityLaw(type)
  return name + ' — ' + (law === generalLaw ? 'RA 7277 (general PWD protection)' : law)
}
