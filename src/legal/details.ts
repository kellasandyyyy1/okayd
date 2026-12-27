// Fill these in before okayd goes online. Both pages, Settings and the notice at
// the top of the pages use them.
export const OPERATOR = '' // your full name, or your registered business name
export const CONTACT_EMAIL = 'okayd@support.com' // where people send privacy requests and complaints
export const ADDRESS = '' // city and country are the minimum

/** Change both when the text changes in a way that matters. New accounts save the version they agreed to. */
export const UPDATED = 'December 27, 2026'
export const VERSION = '2026-12-27'

export const operator = OPERATOR || '[owner’s name not added yet]'
export const contact = CONTACT_EMAIL || '[contact email not added yet]'
export const address = ADDRESS || '[address not added yet]'
export const incomplete = !OPERATOR || !CONTACT_EMAIL || !ADDRESS
