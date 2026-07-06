export interface Receipt {
  _id: string;
  userId: string;
  itemName: string;
  price: number;
  purchaseDate: string;
  warrantyMonths: number;
  expiryDate: string;
  imageUrl: string;
  tags: string[];
  isAlertSent: boolean;
  createdAt: string;
  updatedAt: string;
}
