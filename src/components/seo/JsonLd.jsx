// schema.org data for search engines, as one or more <script> tags.
const JsonLd = ({ data }) => (Array.isArray(data) ? data : [data]).filter(Boolean).map((d, i) => (
  <script
    // eslint-disable-next-line react/no-array-index-key
    key={i}
    type="application/ld+json"
    dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, '\\u003c') }}
  />
));

export default JsonLd;
