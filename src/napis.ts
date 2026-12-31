export function ustawNapis(element: Element, napis: string) {
	const wezel = element.firstChild;
	if (wezel instanceof Text && wezel === element.lastChild) wezel.data = napis;
	else element.textContent = napis;
}
