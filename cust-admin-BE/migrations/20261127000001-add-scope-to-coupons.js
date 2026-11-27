'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('coupons', 'applicable_category_ids', {
      type: Sequelize.ARRAY(Sequelize.INTEGER),
      allowNull: false,
      defaultValue: []
    });
    await queryInterface.addColumn('coupons', 'applicable_product_ids', {
      type: Sequelize.ARRAY(Sequelize.INTEGER),
      allowNull: false,
      defaultValue: []
    });
  },
  down: async (queryInterface) => {
    await queryInterface.removeColumn('coupons', 'applicable_category_ids');
    await queryInterface.removeColumn('coupons', 'applicable_product_ids');
  }
};
