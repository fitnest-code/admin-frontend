/** A person's first or last name: letters only (any alphabet, incl. ə ğ ı ö ü ş ç), single spaces, hyphens or apostrophes between letters. */
const PERSON_NAME = /^\p{L}+(?:[ '\-ʼ’]\p{L}+)*$/u

export const isPersonName = (value: string) => {
  const name = value.trim()
  return name.length >= 2 && name.length <= 50 && PERSON_NAME.test(name)
}

/** Azerbaijani mobile number as PhoneInput stores it. */
export const isAzMobile = (value: string) => /^\+994(10|50|51|55|60|70|77|99)\d{7}$/.test(value)

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
