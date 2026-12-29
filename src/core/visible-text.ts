/** Some invisible characters have a function inside a text, such as in emoji, but not alone. */
const visibleCharacter = /[^\p{Default_Ignorable_Code_Point}\p{Control}\s]/u;

/** Tells whether a text shows anything. A text can be blank although it is not empty. */
export function hasVisibleText(text: string): boolean {
  return visibleCharacter.test(text);
}
