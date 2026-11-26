// What can be bought on a website (Module 8): a new guest post, or a link
// added to an article that is already published there (a "niche edit").

export const PRODUCTS = ['guest_post', 'link_insertion'];
export const PRODUCT_LABEL = { guest_post: 'Guest post', link_insertion: 'Link insertion' };
export const isInsertion = (x) => x?.product === 'link_insertion';

// The price of a product on a listing, or 0 when it isn't sold there.
export const productPrice = (listing, product) => (product === 'link_insertion' ? listing?.linkInsertionPrice || 0 : listing?.price || 0);
