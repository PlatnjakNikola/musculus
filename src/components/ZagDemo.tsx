/**
 * A small looping picture of how a warm-up set is marked: a finger taps the set number, it turns into W and the button
 * says "Save warm-up set". Only a picture: the text next to it says the same for screen readers.
 */
export function ZagDemo() {
  return (
    <div className="zag-demo" aria-hidden="true">
      <div className="zag-demo-glava"><span>Set</span><span>Last time</span><span>Today</span><span /></div>
      <div className="zag-demo-red">
        <span className="zag-demo-broj">
          <span className="zd-a">1</span><span className="zd-b">W</span>
          <span className="zag-demo-prst" />
        </span>
        <span className="zag-demo-prosli">95 × 6</span>
        <span className="zag-demo-danas">40 × 10</span>
        <span className="zag-demo-krug" />
      </div>
      <div className="zag-demo-gumb"><span className="zd-a">Save 40 × 10</span><span className="zd-b">Save warm-up set</span></div>
    </div>
  );
}
