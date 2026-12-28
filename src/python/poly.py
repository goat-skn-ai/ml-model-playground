from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import PolynomialFeatures, StandardScaler


def fit_curve(inputs, target):
    poly = PolynomialFeatures(degree=degree, include_bias=False)
    values = poly.fit_transform(inputs)
    scaler = StandardScaler()
    values = scaler.fit_transform(values)
    model = LinearRegression().fit(values, target)
    return poly, scaler, model


def fit_model(rows):
    return fit_curve(X.iloc[rows].to_numpy(), y[rows])


def predict_values(fitted, inputs):
    poly, scaler, model = fitted
    values = poly.transform(inputs)
    values = scaler.transform(values)
    return model.predict(values), None


def predict(fitted, rows):
    return predict_values(fitted, X.iloc[rows].to_numpy())


def learned(fitted, rows):
    poly, _, model = fitted
    names = poly.get_feature_names_out(X.columns)
    print('만든 열 수', len(names), '계수', model.coef_, '절편', model.intercept_)
    info = dict(rows=len(rows), features=list(names), nodes=[],
                importance=model.coef_.tolist(), intercept=float(model.intercept_))
    # chart
    axis = X.iloc[rows, 0].to_numpy()
    grid = np.linspace(axis.min(), axis.max(), 121)
    curve_model = fit_curve(axis[:, None], y[rows])
    prediction, _ = predict_values(curve_model, grid[:, None])
    info['curve'] = np.column_stack((grid, prediction)).tolist()
    info['points'] = np.column_stack((axis, y[rows])).tolist()
    # end chart
    return info
