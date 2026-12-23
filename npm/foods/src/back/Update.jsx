import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { updateFood } from "../api";
import Page from "../ui/Page";
import FoodForm from "./FoodForm";
import { FoodLoader } from "./Read";

const toFormValues = (food) => ({
  name: String(food.productName),
  price: String(food.price),
  description: String(food.description),
  type: food.productType,
  image: food.productImage,
});

export default function Update() {
  const { id } = useParams();
  const navigate = useNavigate();

  const handleSubmit = async (values) => {
    await updateFood(id, values);
    navigate("/form", { state: { message: `«${values.name}» хадгалагдлаа` } });
  };

  return (
    <FoodLoader id={id} title="Хоол засах">
      {(food) => (
        <Page title="Хоол засах">
          <FoodForm key={food.id} initial={toFormValues(food)} submitLabel="Хадгалах" onSubmit={handleSubmit} />
        </Page>
      )}
    </FoodLoader>
  );
}
