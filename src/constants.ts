export interface Product {
  id: string;
  name: string;
  description?: string;
  price: string;
  image: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 'oleo',
    name: 'ÓLEO DE SOJA VITALIV',
    price: '5,99',
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800&auto=format&fit=crop&q=60', // Generic oil
  },
  {
    id: 'leite',
    name: 'LEITE JUSSARA 1L INTEGRAL',
    price: '4,99',
    image: 'https://images.unsplash.com/photo-1550583726-226ff225910a?w=800&auto=format&fit=crop&q=60', // Generic milk
  },
  {
    id: 'cafe',
    name: 'CAFÉ SIMONENSE OU LA SANTE',
    price: '23,99',
    image: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&auto=format&fit=crop&q=60', // Generic coffee
  },
  {
    id: 'coca',
    name: 'COCA COLA 2L',
    price: '8,99',
    image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=800&auto=format&fit=crop&q=60', // Generic soda
  },
  {
    id: 'brahma',
    name: 'CERVEJA BRAHMA LATA 350ML',
    price: '2,99',
    image: 'https://images.unsplash.com/photo-1584225064785-c62a8b43d148?w=800&auto=format&fit=crop&q=60', // Generic beer
  },
  {
    id: 'mais',
    name: 'E MUITO MAIS OFERTAS!',
    price: '0,00',
    description: 'Venha conferir em nossa loja as melhores promoções da região!',
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=60', // Generic supermarket aisle
  }
];
