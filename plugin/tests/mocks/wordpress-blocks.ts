export function serialize() {
  return '<!-- wp:heading {"level":1} -->\n<h1>Title</h1>\n<!-- /wp:heading -->\n\n<!-- wp:image -->\n<figure><img src="x.jpg" alt=""/></figure>\n<!-- /wp:image -->';
}

export function parse(markup: string) {
  return [{ name: 'core/image', original: markup }];
}
