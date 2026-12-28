export default function Highlight({children, color}) {
    return (
        <span
            className="ce-highlight-badge"
            style={{
                backgroundColor: color,
                borderRadius: '6px',
                color: '#fff',
                padding: '0.14em 0.52em',
                fontSize: '0.9em',
                fontWeight: 500,
                lineHeight: 1.45,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25em',
                verticalAlign: 'baseline',
            }}>
      {children}
    </span>
    );
}