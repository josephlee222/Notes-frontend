// For tests: clipboard HTML as other programs write it, with made-up words.
const word = (body) => `<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><meta name=Generator content="Microsoft Word 15">
<link rel=File-List href="file:///C:/Users/x/AppData/Local/Temp/msohtmlclip1/01/clip_filelist.xml">
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Normal</w:View></w:WordDocument></xml><![endif]-->
<style><!--
 p.MsoNormal, li.MsoNormal {mso-style-unhide:no; margin:0cm; font-size:12.0pt; font-family:"Aptos",sans-serif;}
 @list l0:level1 {mso-level-number-format:bullet; mso-level-text:·; font-family:Symbol;}
--></style></head><body lang=EN-GB style='tab-interval:36.0pt'><!--StartFragment-->
${body}
<!--EndFragment--></body></html>`;
const item = (level, sign, text, font = 'Symbol') => `<p class=MsoListParagraphCxSpMiddle style='margin-left:${36 * level}.0pt;mso-add-space:auto;
text-indent:-18.0pt;mso-list:l0 level${level} lfo1'><![if !supportLists]><span lang=EN-GB style='font-family:${font};mso-bidi-font-family:${font}'><span
style='mso-list:Ignore'>${sign}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span></span><![endif]><span lang=EN-GB>${text}<o:p></o:p></span></p>`;

export const wordLists = word(
  `<p class=MsoNormal>Plan<o:p></o:p></p>\n${[item(1, '·', 'First'), item(2, 'o', 'Under it', '"Courier New"'), item(3, '1.', 'Deep', 'Aptos'), item(3, '2.', 'Deeper', 'Aptos'), item(1, '·', 'Second <b>part</b>'), item(1, '3.', 'Third step', 'Aptos'), item(1, '4.', 'Fourth step', 'Aptos')].join('\n')}\n<p class=MsoNormal>End<o:p></o:p></p>`,
);
export const wordText = word(`<p class=MsoTitle>My plan<o:p></o:p></p>
<h2 style='mso-list:l1 level1 lfo2'><![if !supportLists]><span style='mso-list:Ignore'>1.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span><![endif]>Start<o:p></o:p></h2>
<p class=MsoNormal>A line that Word
broke in two.<o:p></o:p></p>
<p class=MsoNormal><o:p>&nbsp;</o:p></p>
<p class=MsoNormal>Another <i style='mso-bidi-font-style:normal'>one</i>.<!--[if gte vml 1]><v:shape id="p1"></v:shape><![endif]--><![if !vml]><img width=10 height=10 src="file:///C:/Users/x/clip_image002.png"><![endif]><o:p></o:p></p>`);
const box = (sign, text) => `<p class=MsoNormal><w:Sdt CheckBox="t" ID="-1"><span style='font-family:"MS Gothic"'>${sign}</span></w:Sdt> ${text}<o:p></o:p></p>`;
export const wordBoxes = word(`<p class=MsoNormal>Shopping<o:p></o:p></p>\n${box('☐', 'Milk')}\n${box('☒', 'Eggs')}\n<p class=MsoNormal>Do you agree? ☐ Yes ☐ No<o:p></o:p></p>`);

const online = (level, text) => `<div class="ListContainerWrapper SCXW1" style="margin:0"><ul class="BulletListStyle1 SCXW1" role="list"><li data-leveltext="" data-font="Symbol" data-listid="1" data-aria-posinset="1" data-aria-level="${level}" role="listitem" class="OutlineElement Ltr SCXW1"><p class="Paragraph SCXW1"><span class="TextRun SCXW1"><span class="NormalTextRun SCXW1">${text}</span></span><span class="EOP SCXW1" data-ccp-props="{}">&nbsp;</span></p></li></ul></div>`;
export const wordOnline = `<meta charset="utf-8">${online(1, 'One')}${online(2, 'Two')}${online(1, 'Three')}<div class="OutlineElement Ltr SCXW1"><p class="Paragraph SCXW1"><span class="TextRun SCXW1">Text</span></p></div>`;

const run = (text, css = '') => `<span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;font-style:normal;text-decoration:none;white-space:pre;white-space:pre-wrap;${css}">${text}</span>`;
const docs = (body) => `<meta charset='utf-8'><b style="font-weight:normal;" id="docs-internal-guid-0a1b2c3d">${body}</b><br class="Apple-interchange-newline">`;
export const docsText = docs(
  `<h1 dir="ltr" style="line-height:1.38;margin-top:20pt">${run('Trip', 'font-size:20pt')}</h1><p dir="ltr" style="line-height:1.38">${run('Plain ')}${run('bold', 'font-weight:700')}${run(' ')}${run('slanted', 'font-style:italic')}${run(' ')}${run('gone', 'text-decoration:line-through')}</p><br /><p dir="ltr">${run('End')}</p>`,
);
const check = (level, on, text) => `<li dir="ltr" style="list-style-type:none;margin-left:-18pt" role="checkbox" aria-checked="${on}" aria-level="${level}"><img src="data:image/png;base64,iVBORw0KGgo=" width="17.6px" height="17.6px" alt="${on ? '' : 'un'}checked" aria-roledescription="checkbox" /><p dir="ltr" style="display:inline-block;vertical-align:top" role="presentation">${run(text, on ? 'text-decoration:line-through' : '')}</p></li>`;
export const docsChecklist = docs(`<ul style="margin-top:0;padding-inline-start:28px;">${check(1, false, 'Tent')}<ul style="margin-top:0">${check(2, false, 'Pegs')}</ul>${check(1, true, 'Stove')}${check(1, false, 'Rope')}</ul>`);

export const githubTasks = `<meta charset='utf-8'><ul class="contains-task-list" style="box-sizing: border-box; padding: 0px;"><li class="task-list-item" style="box-sizing: border-box; list-style-type: none;"><input type="checkbox" id="" disabled="" class="task-list-item-checkbox"><span> </span>todo</li><li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" checked="" disabled=""> done<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked="" disabled=""> part <strong style="font-weight: 600;">one</strong></li></ul></li></ul>`;
const keep = (on, text) => `<div class="a1"><div class="b2" role="checkbox" aria-checked="${on}" tabindex="0"></div><div class="c3"><div contenteditable="true" role="textbox" dir="ltr">${text}</div></div></div>`;
export const keepList = `<meta charset='utf-8'><div class="list">${keep(false, 'milk')}${keep(true, 'eggs')}</div>`;

export const excel = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta name=ProgId content=Excel.Sheet>
<style><!--table
	{mso-displayed-decimal-separator:"\\.";}
.font5
	{color:windowtext; font-size:8.0pt;}
td
	{padding-top:1px; font-weight:400; font-style:normal; text-decoration:none; mso-number-format:General;}
.xl65
	{font-weight:700; text-align:left;}
--></style></head><body link="#0563C1" vlink="#954F72">
<table border=0 cellpadding=0 cellspacing=0 width=128 style='border-collapse:collapse;width:96pt'>
<!--StartFragment--> <col width=64 span=2 style='width:48pt'>
 <tr height=20 style='height:15.0pt'>
  <td height=20 class=xl65 width=64 style='height:15.0pt;width:48pt'>Item</td>
  <td class=xl65 width=64 style='width:48pt'>Price</td>
 </tr>
 <tr height=20><td height=20>Tent</td><td align=right>120</td></tr>
 <tr height=20><td height=20 class=xl65>Total</td><td align=right>120</td></tr>
 <![if supportMisalignedColumns]><tr height=0 style='display:none'><td width=64></td><td width=64></td></tr><![endif]>
<!--EndFragment--></table></body></html>`;
export const sheets = `<meta charset='utf-8'><google-sheets-html-origin><style type="text/css"><!--td {border: 1px solid #cccccc;}br {mso-data-placement:same-cell;}--></style><table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0" cellpadding="0" dir="ltr" border="1" data-sheets-root="1" style="table-layout:fixed;font-size:10pt;font-family:Arial;width:0px;border-collapse:collapse;border:none"><colgroup><col width="100"/><col width="100"/></colgroup><tbody><tr style="height:21px;"><td style="overflow:hidden;padding:2px 3px;vertical-align:bottom;font-weight:bold;">Name</td><td style="padding:2px 3px;font-weight:bold;">Qty</td></tr><tr style="height:21px;"><td style="padding:2px 3px;">Rope</td><td style="padding:2px 3px;font-weight:bold;text-align:right;">3</td></tr></tbody></table>`;

export const vscode = (lines) => `<meta charset='utf-8'><div style="color: #cccccc;background-color: #1f1f1f;font-family: Menlo, Monaco, 'Courier New', monospace;font-weight: normal;font-size: 12px;line-height: 18px;white-space: pre;">${lines.map((l) => (l ? `<div><span style="color: #569cd6;">${l}</span></div>` : '<br>')).join('')}</div>`;
export const intellij = (body) => `<html><head><meta http-equiv="content-type" content="text/html; charset=UTF-8"></head><body><pre style="background-color:#2b2b2b;color:#a9b7c6;font-family:'JetBrains Mono',monospace;font-size:9.8pt;">${body}</pre></body></html>`;
