import * as Blockly from 'blockly';

/**
 * Replaces Blockly's default comment icon (circle) with a sticky note shape.
 * Inherits all comment behaviour (text, bubble, serialization) from CommentIcon.
 */
export class StickyNoteIcon extends Blockly.icons.CommentIcon {
  override initView(pointerdownListener: (e: PointerEvent) => void): void {
    super.initView(pointerdownListener);
    if (!this.svgRoot) return;

    // Super drew a circle + path — replace with sticky note.
    while (this.svgRoot.firstChild) {
      this.svgRoot.removeChild(this.svgRoot.firstChild);
    }

    const el = Blockly.utils.dom.createSvgElement(
      Blockly.utils.Svg.TEXT,
      {
        x: '8',
        y: '13',
        'text-anchor': 'middle',
        'font-size': '13',
        'font-family': 'sans-serif',
      },
      this.svgRoot,
    );
    el.textContent = '💬';
  }
}
