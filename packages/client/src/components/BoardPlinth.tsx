const sides = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/** Eight physical walls follow the clipped corners of the tabletop at every camera bearing. */
export function BoardPlinth() {
  return (
    <div className="harbor-plinth" aria-hidden="true">
      <div className="harbor-plinth-foot" />
      {sides.map((side, index) => (
        <div key={side} className="harbor-plinth-wall" data-edge={side}>
          {index % 2 === 0 && (
            <span className="harbor-plinth-fittings">
              <i />
              <i />
              <i />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
