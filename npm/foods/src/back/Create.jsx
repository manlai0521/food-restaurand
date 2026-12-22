import React from "react";
import { useNavigate } from "react-router-dom";
import { createFood } from "../api";
import Page from "../ui/Page";
import FoodForm from "./FoodForm";

export default function Create() {
  const navigate = useNavigate();

  const handleSubmit = async (values) => {
    await createFood(values);
    navigate("/form");
  };

  return (
    <Page title="Хоол нэмэх">
      <FoodForm submitLabel="Хоол нэмэх" onSubmit={handleSubmit} />
    </Page>
  );
}
