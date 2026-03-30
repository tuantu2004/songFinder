// FR-04: Làm sạch text nhận diện giọng nói
export function cleanLyrics(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\sàáảãạăắặẳẵẻẹêếệểễíỉịóôộồổỗùúủũụưứựđ]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
