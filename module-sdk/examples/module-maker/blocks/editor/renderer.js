// How blocks are drawn: the rounded ones of Blockly ("zelos") with our measures, a soft top for those that begin something, and no glow.
import * as Blockly from 'blockly/core';

const { ConstantProvider, Drawer, PathObject, Renderer, RenderInfo } = Blockly.zelos;
export const PILL = 28; // height of what is chosen or written in a block
const HAT = 22; // radius of the corners at the top of a block that begins something
const AROUND = 3; // over and under what is in a value
const SIDE = 14; // at both ends of a block
const TAB = { width: 26, height: 6, round: 5 };

class Measures extends ConstantProvider {
  constructor() {
    super();
    this.CORNER_RADIUS = 8;
    this.NOTCH_WIDTH = TAB.width;
    this.NOTCH_HEIGHT = TAB.height;
    this.NOTCH_OFFSET_LEFT = 20;
    this.STATEMENT_INPUT_NOTCH_OFFSET = 20;
    this.STATEMENT_BOTTOM_SPACER = -TAB.height;
    this.STATEMENT_INPUT_PADDING_LEFT = 16;
    this.STATEMENT_INPUT_SPACER_MIN_WIDTH = 140;
    this.BOTTOM_ROW_AFTER_STATEMENT_MIN_HEIGHT = 20;
    this.TOP_ROW_MIN_HEIGHT = 8;
    this.BOTTOM_ROW_MIN_HEIGHT = 8;
    this.EMPTY_STATEMENT_INPUT_HEIGHT = 28;
    this.EMPTY_INLINE_INPUT_HEIGHT = PILL;
    this.EMPTY_INLINE_INPUT_PADDING = 16;
    this.DUMMY_INPUT_SHADOW_MIN_HEIGHT = PILL - 2 * AROUND;
    this.FIELD_BORDER_RECT_RADIUS = PILL / 2;
    this.FIELD_BORDER_RECT_X_PADDING = 12;
    this.FIELD_BORDER_RECT_COLOUR = '#fff';
    this.ADD_START_HATS = false;
    this.SHAPE_IN_SHAPE_PADDING = { ...this.SHAPE_IN_SHAPE_PADDING, 2: { ...this.SHAPE_IN_SHAPE_PADDING[2], 0: 14, 2: 5 } };
  }
  setFontConstants_(theme) {
    super.setFontConstants_(theme);
    this.FIELD_BORDER_RECT_HEIGHT = PILL;
    this.FIELD_DROPDOWN_BORDER_RECT_HEIGHT = PILL;
  }
  makeNotch() {
    const { width, height, round: r } = TAB;
    const path = (way) => {
      const sweep = way > 0 ? 0 : 1;
      return `v ${height - r} a ${r} ${r} 0 0 ${sweep} ${way * r},${r} h ${way * (width - 2 * r)} a ${r} ${r} 0 0 ${sweep} ${way * r},${-r} v ${r - height}`;
    };
    return { type: this.SHAPES.NOTCH, width, height, pathLeft: path(1), pathRight: path(-1) };
  }
  // (look.js has it all.)
  getCSS_() {
    return [];
  }
}

/** How high a row is, and how much room is at its ends. */
class Info extends RenderInfo {
  createRows_() {
    super.createRows_();
    if (this.outputConnection) this.topRow.minHeight = this.bottomRow.minHeight = AROUND;
    for (const row of this.rows) {
      if (!Blockly.blockRendering.Types.isInputRow(row) || row.hasStatement) continue;
      row.minHeight = !this.outputConnection ? 32 : this.block_.isShadow() && this.block_.isSimpleReporter() ? PILL - 2 * AROUND : PILL;
    }
  }
  getInRowSpacing_(prev, next) {
    const { Types } = Blockly.blockRendering;
    const atEnd = (!prev && next && !Types.isStatementInput(next) && !Types.isLeftRoundedCorner(next)) || (!next && prev && !Types.isStatementInput(prev) && !Types.isRightRoundedCorner(prev));
    if (atEnd && !this.outputConnection && (Types.isField(next || prev) || Types.isInlineInput(next || prev) || Types.isIcon(next || prev))) return SIDE;
    return super.getInRowSpacing_(prev, next);
  }
  // (It would push what comes after a short word away from the notch. The notch is above it here.)
  adjustXPosition_() {}
}

const begins = ({ topRow, outputConnection }) => !topRow.hasPreviousConnection && !outputConnection;
class Pen extends Drawer {
  drawTop_() {
    if (!begins(this.info_)) return super.drawTop_();
    this.positionPreviousConnection_();
    this.outlinePath_ += ` M 0,${this.info_.startY + HAT} a ${HAT} ${HAT} 0 0 1 ${HAT},${-HAT} h ${this.info_.topRow.width - 2 * HAT} a ${HAT} ${HAT} 0 0 1 ${HAT},${HAT}`;
  }
  drawRightSideRow_(row) {
    if (begins(this.info_) && row.yPos + row.height <= this.info_.startY + HAT) return;
    // (Under what is inside a block comes only the corner: its row may end above it, and the next row draws the line on.)
    if (row.followsStatement && !row.precedesStatement) this.outlinePath_ += this.constants_.INSIDE_CORNERS.pathBottomRight;
    else super.drawRightSideRow_(row);
  }
}

class Paint extends PathObject {
  applyColour(block) {
    super.applyColour(block);
    const { colourPrimary, colourTertiary } = this.style;
    this.svgPath.setAttribute('fill', colourPrimary);
    this.svgPath.setAttribute('stroke', block.outputConnection ? 'rgba(255, 255, 255, .38)' : colourTertiary);
  }
  setOutlinePath(name, path) {
    super.setOutlinePath(name, path);
    this.getOutlinePath(name).setAttribute('fill', this.style.colourSecondary);
  }
}

class Rounded extends Renderer {
  makeConstants_() {
    return new Measures();
  }
  makeRenderInfo_(block) {
    return new Info(this, block);
  }
  makeDrawer_(block, info) {
    return new Pen(block, info);
  }
  makePathObject(root, style) {
    return new Paint(root, style, this.getConstants());
  }
}

Blockly.blockRendering.register('maker', Rounded);
// (The quick way to show where a block will go is only on by itself for the renderers that Blockly knows.)
Blockly.InsertionMarkerPreviewer.useFastInsertionMarkers = true;
